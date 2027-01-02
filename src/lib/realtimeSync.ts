import { getActiveStoreId } from "@/lib/storeDeviceStorage";
// Supabase Realtime-based sync manager for cross-device data synchronization
import { supabase } from '@/integrations/supabase/client';
import { RealtimeChannel } from '@supabase/supabase-js';
import {
  supplierStorage,
  salesStorage,
  productStorage,
  orderStorage,
  customerStorage,
  adjustmentStorage,
  purchaseOrderStorage,
  expenseStorage,
  returnStorage,
  tombstones,
} from './storage';
import { employeeStorage } from './employeeStorage';
import { locationStorage, transferStorage } from './locationStorage';
import { couponStorage } from './couponStorage';
import { loyaltyStorage } from './loyaltyStorage';
import { syncHistoryManager } from './syncHistory';
import { pushNotificationManager } from './pushNotifications';
import { offlineManager } from './offlineManager';
import { conflictManager } from './conflictManager';
import { receivableStorage } from './receivableStorage';
import { financialArchive } from './financialArchive';
import { supplierPayableStorage } from './supplierPayableStorage';
import { salaryStorage } from './salaryStorage';

type SyncCallback = () => void;
type SyncStatusCallback = (status: SyncStatus) => void;

export interface SyncStatus {
  isOnline: boolean;
  lastSyncTime: string | null;
  pendingChanges: number;
  connectedDevices: number;
}

export type SyncEventType = 
  | 'SUPPLIER_LEDGER_UPDATE'
  | 'SALARY_LEDGER_UPDATE'
  | 'SALES_UPDATE'
  | 'SUPPLIER_UPDATE'
  | 'PRODUCT_UPDATE'
  | 'ORDER_UPDATE'
  | 'RECEIVABLE_PAYMENT_UPDATE'
  | 'FINANCIAL_ARCHIVE_UPDATE'
  | 'CUSTOMER_UPDATE'
  | 'RETURN_UPDATE'
  | 'STOCK_ADJUSTMENT_UPDATE'
  | 'PURCHASE_ORDER_UPDATE'
  | 'EXPENSE_UPDATE'
  | 'EMPLOYEE_UPDATE'
  | 'LOCATION_UPDATE'
  | 'TRANSFER_UPDATE'
  | 'COUPON_UPDATE'
  | 'LOYALTY_UPDATE'
  | 'DASHBOARD_REFRESH'
  | 'FULL_SYNC_REQUEST'
  | 'FULL_SYNC_RESPONSE';

interface SyncMessage {
  type: SyncEventType;
  data: any;
  timestamp: string;
  senderId: string;
  storeId: string;
  /** Deletion tombstones so peers drop records deleted on another device. */
  deletions?: Record<string, number>;
}

// Conflict detection window in milliseconds (records edited within this window are potential conflicts)
const CONFLICT_WINDOW_MS = 60000; // 1 minute

// Conflict resolution: merge records by comparing updatedAt timestamps
// Also detects and registers conflicts for user resolution
const mergeRecordsWithConflictDetection = <T extends { id: string; updatedAt?: string }>(
  local: T[],
  remote: T[],
  dataType: string,
  remoteDeviceId: string
): T[] => {
  const merged = new Map<string, T>();
  
  // Add all local records
  local.forEach(record => merged.set(record.id, record));
  
  // Never resurrect records this device deleted.
  remote = tombstones.filterDeleted(remote);
  
  // Merge remote records with conflict detection
  remote.forEach(remoteRecord => {
    const localRecord = merged.get(remoteRecord.id);
    
    if (!localRecord) {
      // New record from remote
      merged.set(remoteRecord.id, remoteRecord);
    } else {
      // Compare timestamps
      const localTime = new Date(localRecord.updatedAt || '1970-01-01').getTime();
      const remoteTime = new Date(remoteRecord.updatedAt || '1970-01-01').getTime();
      const timeDiff = Math.abs(localTime - remoteTime);
      
      // Check for potential conflict (both edited within a short window)
      const hasContentChanges = JSON.stringify(localRecord) !== JSON.stringify(remoteRecord);
      
      if (hasContentChanges && timeDiff < CONFLICT_WINDOW_MS && timeDiff > 0) {
        // Register conflict for user resolution
        conflictManager.addConflict(
          remoteRecord.id,
          dataType,
          localRecord,
          remoteRecord,
          remoteDeviceId
        );
        // Keep local version until user resolves
        // The merged map already has localRecord
      } else if (remoteTime > localTime) {
        // Remote is newer, use it
        merged.set(remoteRecord.id, remoteRecord);
      }
      // If local is newer or same, keep local (already in map)
    }
  });
  
  return tombstones.filterDeleted(Array.from(merged.values()));
};

// Simple merge without conflict detection (for backwards compatibility)
const mergeRecords = <T extends { id: string; updatedAt?: string }>(
  local: T[],
  remote: T[]
): T[] => {
  const merged = new Map<string, T>();
  
  local.forEach(record => merged.set(record.id, record));
  
  // Never resurrect records this device deleted.
  remote = tombstones.filterDeleted(remote);
  
  remote.forEach(remoteRecord => {
    const localRecord = merged.get(remoteRecord.id);
    
    if (!localRecord) {
      merged.set(remoteRecord.id, remoteRecord);
    } else {
      const localTime = new Date(localRecord.updatedAt || '1970-01-01').getTime();
      const remoteTime = new Date(remoteRecord.updatedAt || '1970-01-01').getTime();
      
      if (remoteTime > localTime) {
        merged.set(remoteRecord.id, remoteRecord);
      }
    }
  });
  
  return tombstones.filterDeleted(Array.from(merged.values()));
};

class RealtimeSyncManager {
  private channel: RealtimeChannel | null = null;
  private syncCallbacks = new Set<SyncCallback>();
  private statusCallbacks = new Set<SyncStatusCallback>();
  private deviceId: string;
  private status: SyncStatus = {
    isOnline: false,
    lastSyncTime: null,
    pendingChanges: 0,
    connectedDevices: 0,
  };
  private pendingMessages: SyncMessage[] = [];
  private isInitialized = false;
  private storeId: string | null = null;
  private generation = 0;

  constructor() {
    this.deviceId = this.getOrCreateDeviceId();

  }

  private getOrCreateDeviceId(): string {
    const storedId = localStorage.getItem('bazar-sahara-device-id');
    if (storedId) return storedId;
    
    const newId = `device-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;
    localStorage.setItem('bazar-sahara-device-id', newId);
    return newId;
  }

  public async connectStore(storeId: string) {
    if(this.storeId === storeId && this.isInitialized)return;
    await this.disconnect();
    if(getActiveStoreId()!==storeId)return;
    this.storeId=storeId;
    await this.initialize();
  }

  private async initialize() {
    if (this.isInitialized || !this.storeId || this.storeId !== getActiveStoreId()) return;
    const generation = this.generation;
    this.isInitialized = true;

    try {
      // Create a broadcast channel for real-time sync
      this.channel = supabase.channel(`pos-sync:${this.storeId}`, {
        config: {
          private: true,
          broadcast: { self: false }, // Don't receive own messages
          presence: { key: this.deviceId },
        },
      });

      // Set up presence tracking
      this.channel.on('presence', { event: 'sync' }, () => {
        const state = this.channel?.presenceState() || {};
        this.status.connectedDevices = Object.keys(state).length;
        this.notifyStatusChange();
      });

      this.channel.on('presence', { event: 'join' }, ({ key, newPresences }) => {
        console.log('🟢 Device joined:', key);
        this.status.connectedDevices++;
        this.notifyStatusChange();
        
        // When a new device joins, send current data
        if (newPresences && newPresences.length > 0) {
          this.sendFullSync();
        }
      });

      this.channel.on('presence', { event: 'leave' }, ({ key }) => {
        console.log('🔴 Device left:', key);
        this.status.connectedDevices = Math.max(0, this.status.connectedDevices - 1);
        this.notifyStatusChange();
      });

      // Set up broadcast message handling
      this.channel.on('broadcast', { event: 'sync' }, ({ payload }) => {
        if(generation!==this.generation)return;
        this.handleIncomingMessage(payload as SyncMessage);
      });

      // Subscribe to the channel
      const status = await this.channel.subscribe(async (status) => {
        if(generation!==this.generation)return;
        if (status === 'SUBSCRIBED') {
          console.log('✅ Connected to real-time sync channel');
          this.status.isOnline = true;
          
          // Track presence
          await this.channel?.track({
            device_id: this.deviceId,
            online_at: new Date().toISOString(),
          });
          
          // Flush pending messages from offline queue
          this.flushPendingMessages();
          this.flushOfflineQueue();
          // Re-broadcast durable ledger after reload/reconnect, not just in-memory messages.
          if (supplierPayableStorage.getAll().length) this.syncSupplierLedger();
          if (salaryStorage.getAll().length) this.syncSalaryLedger();
          
          // Notify about coming back online
          const pendingCount = offlineManager.getPendingCount();
          if (pendingCount > 0) {
            pushNotificationManager.notifyOnline(pendingCount);
          }
          
          this.notifyStatusChange();
        } else if (status === 'CLOSED' || status === 'CHANNEL_ERROR') {
          console.log('❌ Disconnected from real-time sync channel');
          this.status.isOnline = false;
          pushNotificationManager.notifyOffline();
          this.notifyStatusChange();
          
          // Attempt reconnection after delay
          setTimeout(() => { if(generation===this.generation) this.reconnect(); }, 5000);
        }
      });
    } catch (error) {
      console.error('Failed to initialize real-time sync:', error);
      this.status.isOnline = false;
      this.notifyStatusChange();
    }
  }

  private flushOfflineQueue() {
    const queue = offlineManager.getQueue();
    if (queue.length === 0) return;

    console.log(`📤 Flushing ${queue.length} offline changes`);
    
    const syncedIds: string[] = [];
    
    queue.forEach(change => {
      try {
        switch (change.dataType) {
          case 'products':
            this.syncProducts();
            break;
          case 'customers':
            this.syncCustomers();
            break;
          case 'orders':
            this.syncOrders();
            break;
          case 'sales':
            this.syncSales();
            break;
          case 'supplierLedger':
            this.syncSupplierLedger();
            break;
          case 'suppliers':
            this.syncSuppliers();
            break;
          case 'employees':
            this.syncEmployees();
            break;
          case 'locations':
            this.syncLocations();
            break;
          case 'transfers':
            this.syncTransfers();
            break;
          case 'expenses':
            this.syncExpenses();
            break;
          case 'returns':
            this.syncReturns();
            break;
          case 'adjustments':
            this.syncStockAdjustments();
            break;
          case 'purchaseOrders':
            this.syncPurchaseOrders();
            break;
        }
        syncedIds.push(change.id);
      } catch (error) {
        console.error(`Failed to sync offline change ${change.id}:`, error);
        offlineManager.incrementRetry(change.id);
      }
    });

    offlineManager.markAsSynced(syncedIds);
  }

  private async reconnect() {
    if (this.status.isOnline || !this.storeId || this.storeId!==getActiveStoreId()) return;
    
    console.log('🔄 Attempting to reconnect...');
    this.isInitialized = false;
    
    if (this.channel) {
      await supabase.removeChannel(this.channel);
      this.channel = null;
    }
    
    await this.initialize();
  }

  private handleIncomingMessage(message: SyncMessage) {
    if (!this.storeId || this.storeId!==getActiveStoreId() || message.storeId!==this.storeId) return;
    // Ignore own messages
    if (message.senderId === this.deviceId) return;

    console.log('📥 Received sync message:', message.type);
    this.status.lastSyncTime = message.timestamp;

    // Adopt the sender's deletions before merging, so records deleted on
    // another device are removed here instead of being merged back in.
    tombstones.merge(message.deletions);

    const dataTypeFromEvent = (type: SyncEventType): string => {
      return type.replace('_UPDATE', '').toLowerCase().replace(/_/g, ' ');
    };

    switch (message.type) {
      case 'SALES_UPDATE':
        if (Array.isArray(message.data)) {
          const merged = mergeRecordsWithConflictDetection(
            salesStorage.getAll(), message.data, 'sales', message.senderId
          );
          salesStorage.save(merged);
          this.trackReceivedSync('sales', message.data, message.senderId);
        }
        break;
      case 'SUPPLIER_UPDATE':
        if (Array.isArray(message.data)) {
          const merged = mergeRecordsWithConflictDetection(
            supplierStorage.getAll(), message.data, 'suppliers', message.senderId
          );
          supplierStorage.save(merged);
          this.trackReceivedSync('suppliers', message.data, message.senderId);
        }
        break;
      case 'SUPPLIER_LEDGER_UPDATE':
        if (Array.isArray(message.data)) { supplierPayableStorage.merge(message.data); this.trackReceivedSync('supplier ledger', message.data, message.senderId); }
        break;
      case 'SALARY_LEDGER_UPDATE':
        if (Array.isArray(message.data)) { salaryStorage.merge(message.data); this.trackReceivedSync('salary record', message.data, message.senderId); }
        break;
      case 'PRODUCT_UPDATE':
        if (Array.isArray(message.data)) {
          const merged = mergeRecordsWithConflictDetection(
            productStorage.getAll(), message.data, 'products', message.senderId
          );
          productStorage.save(merged);
          this.trackReceivedSync('products', message.data, message.senderId);
        }
        break;
      case 'ORDER_UPDATE':
        if (Array.isArray(message.data)) {
          const merged = mergeRecordsWithConflictDetection(
            orderStorage.getAll(), message.data, 'orders', message.senderId
          );
          orderStorage.save(merged);
          this.trackReceivedSync('orders', message.data, message.senderId);
        }
        break;
      case 'FINANCIAL_ARCHIVE_UPDATE':
        if (Array.isArray(message.data)) { financialArchive.merge(message.data); this.trackReceivedSync('financial archive', message.data, message.senderId); }
        break;
      case 'RECEIVABLE_PAYMENT_UPDATE':
        if (Array.isArray(message.data)) { receivableStorage.merge(message.data); this.trackReceivedSync('receivable payments', message.data, message.senderId); }
        break;
      case 'CUSTOMER_UPDATE':
        if (Array.isArray(message.data)) {
          const merged = mergeRecordsWithConflictDetection(
            customerStorage.getAll(), message.data, 'customers', message.senderId
          );
          customerStorage.save(merged);
          this.trackReceivedSync('customers', message.data, message.senderId);
        }
        break;
      case 'RETURN_UPDATE':
        if (Array.isArray(message.data)) {
          const merged = mergeRecordsWithConflictDetection(
            returnStorage.getAll(), message.data, 'returns', message.senderId
          );
          returnStorage.save(merged);
          this.trackReceivedSync('returns', message.data, message.senderId);
        }
        break;
      case 'STOCK_ADJUSTMENT_UPDATE':
        if (Array.isArray(message.data)) {
          const merged = mergeRecordsWithConflictDetection(
            adjustmentStorage.getAll(), message.data, 'adjustments', message.senderId
          );
          adjustmentStorage.save(merged);
          this.trackReceivedSync('adjustments', message.data, message.senderId);
        }
        break;
      case 'PURCHASE_ORDER_UPDATE':
        if (Array.isArray(message.data)) {
          const merged = mergeRecordsWithConflictDetection(
            purchaseOrderStorage.getAll(), message.data, 'purchaseOrders', message.senderId
          );
          purchaseOrderStorage.save(merged);
          this.trackReceivedSync('purchase orders', message.data, message.senderId);
        }
        break;
      case 'EXPENSE_UPDATE':
        if (Array.isArray(message.data)) {
          const merged = mergeRecordsWithConflictDetection(
            expenseStorage.getAll(), message.data, 'expenses', message.senderId
          );
          expenseStorage.save(merged);
          this.trackReceivedSync('expenses', message.data, message.senderId);
        }
        break;
      case 'EMPLOYEE_UPDATE':
        if (Array.isArray(message.data)) {
          const merged = mergeRecordsWithConflictDetection(
            employeeStorage.getAll(), message.data, 'employees', message.senderId
          );
          employeeStorage.save(merged);
          this.trackReceivedSync('employees', message.data, message.senderId);
        }
        break;
      case 'LOCATION_UPDATE':
        if (Array.isArray(message.data)) {
          const merged = mergeRecordsWithConflictDetection(
            locationStorage.getAll(), message.data, 'locations', message.senderId
          );
          locationStorage.save(merged);
          this.trackReceivedSync('locations', message.data, message.senderId);
        }
        break;
      case 'TRANSFER_UPDATE':
        if (Array.isArray(message.data)) {
          const merged = mergeRecordsWithConflictDetection(
            transferStorage.getAll(), message.data, 'transfers', message.senderId
          );
          transferStorage.save(merged);
          this.trackReceivedSync('transfers', message.data, message.senderId);
        }
        break;
      case 'COUPON_UPDATE':
        // Coupons use their own storage format
        break;
      case 'LOYALTY_UPDATE':
        // Loyalty uses its own storage format
        break;
      case 'FULL_SYNC_REQUEST':
        this.sendFullSync();
        break;
      case 'FULL_SYNC_RESPONSE':
        this.applyFullSync(message.data, message.senderId);
        break;
      case 'DASHBOARD_REFRESH':
        // Just trigger callbacks
        break;
    }

    this.notifySyncComplete();
    this.notifyStatusChange();
  }

  private trackReceivedSync(dataType: string, data: any[], senderId: string) {
    syncHistoryManager.addEntry({
      deviceId: senderId,
      eventType: 'received',
      dataType,
      recordCount: data.length,
      details: `Received ${data.length} ${dataType} from device`,
    });

    // Send push notification for data synced from another device
    pushNotificationManager.notifyDataSynced(dataType, data.length, senderId);

    // Mark individual records as recently synced
    data.forEach((record: { id?: string }) => {
      if (record.id) {
        syncHistoryManager.markRecordSynced(record.id, dataType, 'remote');
      }
    });
  }

  private trackSentSync(dataType: string, data: any[]) {
    syncHistoryManager.addEntry({
      deviceId: this.deviceId,
      eventType: 'sent',
      dataType,
      recordCount: data.length,
      details: `Sent ${data.length} ${dataType} to connected devices`,
    });

    // Mark individual records as recently synced
    data.forEach((record: { id?: string }) => {
      if (record.id) {
        syncHistoryManager.markRecordSynced(record.id, dataType, 'local');
      }
    });
  }

  private broadcast(type: SyncEventType, data: any) {
    if(!this.storeId || this.storeId!==getActiveStoreId())return;
    const message: SyncMessage = {
      type,
      data,
      timestamp: new Date().toISOString(),
      senderId: this.deviceId,
      storeId: this.storeId,
      deletions: tombstones.all(),
    };

    if (this.status.isOnline && this.channel) {
      this.channel.send({
        type: 'broadcast',
        event: 'sync',
        payload: message,
      });
      this.status.lastSyncTime = message.timestamp;
      this.status.pendingChanges = 0;
    } else {
      // Queue message for later
      this.pendingMessages.push(message);
      this.status.pendingChanges = this.pendingMessages.length;
    }
    
    this.notifyStatusChange();
  }

  private flushPendingMessages() {
    if (!this.status.isOnline || this.pendingMessages.length === 0) return;

    console.log(`📤 Flushing ${this.pendingMessages.length} pending messages`);
    
    this.pendingMessages.forEach(message => {
      this.channel?.send({
        type: 'broadcast',
        event: 'sync',
        payload: message,
      });
    });
    
    this.pendingMessages = [];
    this.status.pendingChanges = 0;
    this.notifyStatusChange();
  }

  private sendFullSync() {
    const fullData = {
      sales: salesStorage.getAll(),
      suppliers: supplierStorage.getAll(),
      products: productStorage.getAll(),
      orders: orderStorage.getAll(),
      receivablePayments: receivableStorage.getAll(),
      supplierLedger: supplierPayableStorage.getAll(),
      salaryLedger: salaryStorage.getAll(),
      financialArchive: financialArchive.getAll(),
      customers: customerStorage.getAll(),
      returns: returnStorage.getAll(),
      adjustments: adjustmentStorage.getAll(),
      purchaseOrders: purchaseOrderStorage.getAll(),
      expenses: expenseStorage.getAll(),
      employees: employeeStorage.getAll(),
      locations: locationStorage.getAll(),
      transfers: transferStorage.getAll(),
    };

    const totalRecords = Object.values(fullData).reduce(
      (sum, arr) => sum + (Array.isArray(arr) ? arr.length : 0),
      0
    );

    syncHistoryManager.addEntry({
      deviceId: this.deviceId,
      eventType: 'full_sync',
      dataType: 'all data',
      recordCount: totalRecords,
      details: 'Full sync data sent to connected devices',
    });

    this.broadcast('FULL_SYNC_RESPONSE', fullData);
  }

  private applyFullSync(data: any, senderId?: string) {
    console.log('📦 Applying full sync data with conflict resolution');
    
    let totalRecords = 0;

    // Merge with conflict resolution for each data type
    if (data.sales?.length) {
      salesStorage.save(mergeRecords(salesStorage.getAll(), data.sales));
      totalRecords += data.sales.length;
    }
    if (data.suppliers?.length) {
      supplierStorage.save(mergeRecords(supplierStorage.getAll(), data.suppliers));
      totalRecords += data.suppliers.length;
    }
    if (data.products?.length) {
      productStorage.save(mergeRecords(productStorage.getAll(), data.products));
      totalRecords += data.products.length;
    }
    if (data.orders?.length) {
      orderStorage.save(mergeRecords(orderStorage.getAll(), data.orders));
      totalRecords += data.orders.length;
    }
    if (data.salaryLedger?.length) { salaryStorage.merge(data.salaryLedger); totalRecords += data.salaryLedger.length; }
    if (data.supplierLedger?.length) { supplierPayableStorage.merge(data.supplierLedger); totalRecords += data.supplierLedger.length; }
    if (data.financialArchive?.length) { financialArchive.merge(data.financialArchive); totalRecords += data.financialArchive.length; }
    if (data.receivablePayments?.length) { receivableStorage.merge(data.receivablePayments); totalRecords += data.receivablePayments.length; }
    if (data.customers?.length) {
      customerStorage.save(mergeRecords(customerStorage.getAll(), data.customers));
      totalRecords += data.customers.length;
    }
    if (data.returns?.length) {
      returnStorage.save(mergeRecords(returnStorage.getAll(), data.returns));
      totalRecords += data.returns.length;
    }
    if (data.adjustments?.length) {
      adjustmentStorage.save(mergeRecords(adjustmentStorage.getAll(), data.adjustments));
      totalRecords += data.adjustments.length;
    }
    if (data.purchaseOrders?.length) {
      purchaseOrderStorage.save(mergeRecords(purchaseOrderStorage.getAll(), data.purchaseOrders));
      totalRecords += data.purchaseOrders.length;
    }
    if (data.expenses?.length) {
      expenseStorage.save(mergeRecords(expenseStorage.getAll(), data.expenses));
      totalRecords += data.expenses.length;
    }
    if (data.employees?.length) {
      employeeStorage.save(mergeRecords(employeeStorage.getAll(), data.employees));
      totalRecords += data.employees.length;
    }
    if (data.locations?.length) {
      locationStorage.save(mergeRecords(locationStorage.getAll(), data.locations));
      totalRecords += data.locations.length;
    }
    if (data.transfers?.length) {
      transferStorage.save(mergeRecords(transferStorage.getAll(), data.transfers));
      totalRecords += data.transfers.length;
    }

    syncHistoryManager.addEntry({
      deviceId: senderId || 'unknown',
      eventType: 'full_sync',
      dataType: 'all data',
      recordCount: totalRecords,
      details: 'Full sync data received and applied',
    });
    
    this.notifySyncComplete();
  }

  // Manual sync trigger - broadcasts all data to other devices
  public triggerManualSync() {
    console.log('🔄 Manual sync triggered');
    
    syncHistoryManager.addEntry({
      deviceId: this.deviceId,
      eventType: 'manual_sync',
      dataType: 'all data',
      recordCount: 0,
      details: 'Manual sync initiated by user',
    });
    
    this.sendFullSync();
    this.broadcast('FULL_SYNC_REQUEST', {});
    this.status.lastSyncTime = new Date().toISOString();
    this.notifyStatusChange();
    this.notifySyncComplete();
  }

  // Public API for syncing specific data types
  public syncSales() {
    const data = salesStorage.getAll();
    this.broadcast('SALES_UPDATE', data);
    this.trackSentSync('sales', data);
  }

  public syncSuppliers() {
    const data = supplierStorage.getAll();
    this.broadcast('SUPPLIER_UPDATE', data);
    this.trackSentSync('suppliers', data);
  }

  public syncProducts() {
    const data = productStorage.getAll();
    this.broadcast('PRODUCT_UPDATE', data);
    this.trackSentSync('products', data);
  }

  public syncSalaryLedger() { const data = salaryStorage.getAll(); this.broadcast('SALARY_LEDGER_UPDATE', data); this.trackSentSync('salary record', data); }

  public syncSupplierLedger() { const data = supplierPayableStorage.getAll(); this.broadcast('SUPPLIER_LEDGER_UPDATE', data); this.trackSentSync('supplier ledger', data); }

  public syncReceivablePayments() { this.broadcast('RECEIVABLE_PAYMENT_UPDATE', receivableStorage.getAll()); this.broadcast('FINANCIAL_ARCHIVE_UPDATE', financialArchive.getAll()); }

  public syncOrders() {
    const data = orderStorage.getAll();
    this.broadcast('ORDER_UPDATE', data);
    this.broadcast('FINANCIAL_ARCHIVE_UPDATE', financialArchive.getAll());
    this.trackSentSync('orders', data);
  }

  public syncCustomers() {
    const data = customerStorage.getAll();
    this.broadcast('CUSTOMER_UPDATE', data);
    this.trackSentSync('customers', data);
  }

  public syncReturns() {
    const data = returnStorage.getAll();
    this.broadcast('RETURN_UPDATE', data);
    this.trackSentSync('returns', data);
  }

  public syncStockAdjustments() {
    const data = adjustmentStorage.getAll();
    this.broadcast('STOCK_ADJUSTMENT_UPDATE', data);
    this.trackSentSync('adjustments', data);
  }

  public syncPurchaseOrders() {
    const data = purchaseOrderStorage.getAll();
    this.broadcast('PURCHASE_ORDER_UPDATE', data);
    this.trackSentSync('purchase orders', data);
  }

  public syncExpenses() {
    const data = expenseStorage.getAll();
    this.broadcast('EXPENSE_UPDATE', data);
    this.trackSentSync('expenses', data);
  }

  public syncEmployees() {
    const data = employeeStorage.getAll();
    this.broadcast('EMPLOYEE_UPDATE', data);
    this.trackSentSync('employees', data);
  }

  public syncLocations() {
    const data = locationStorage.getAll();
    this.broadcast('LOCATION_UPDATE', data);
    this.trackSentSync('locations', data);
  }

  public syncTransfers() {
    const data = transferStorage.getAll();
    this.broadcast('TRANSFER_UPDATE', data);
    this.trackSentSync('transfers', data);
  }

  public requestDashboardRefresh() {
    this.broadcast('DASHBOARD_REFRESH', {});
    this.notifySyncComplete();
  }

  public requestFullSync() {
    this.broadcast('FULL_SYNC_REQUEST', {});
  }

  // Subscribe to sync completion events
  public onSync(callback: SyncCallback) {
    this.syncCallbacks.add(callback);
    return () => this.syncCallbacks.delete(callback);
  }

  // Subscribe to status changes
  public onStatusChange(callback: SyncStatusCallback) {
    this.statusCallbacks.add(callback);
    callback(this.status);
    return () => this.statusCallbacks.delete(callback);
  }

  public getStatus(): SyncStatus {
    return { ...this.status };
  }

  private notifySyncComplete() {
    this.syncCallbacks.forEach(callback => {
      try {
        callback();
      } catch (error) {
        console.error('Error in sync callback:', error);
      }
    });
  }

  private notifyStatusChange() {
    this.statusCallbacks.forEach(callback => {
      try {
        callback(this.status);
      } catch (error) {
        console.error('Error in status callback:', error);
      }
    });
  }

  // Cleanup
  public async disconnect() {
    this.generation++;
    this.storeId = null;
    this.isInitialized = false;
    this.pendingMessages = [];
    this.status.connectedDevices = 0;
    this.status.pendingChanges = 0;
    if (this.channel) {
      await supabase.removeChannel(this.channel);
      this.channel = null;
    }
    this.status.isOnline = false;
    this.notifyStatusChange();
  }
}

// Singleton instance
export const realtimeSyncManager = new RealtimeSyncManager();

// Convenience hook
export const useRealtimeSyncManager = () => realtimeSyncManager;
