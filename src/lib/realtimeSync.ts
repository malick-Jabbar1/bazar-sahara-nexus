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
} from './storage';
import { employeeStorage } from './employeeStorage';
import { locationStorage, transferStorage } from './locationStorage';
import { couponStorage } from './couponStorage';
import { loyaltyStorage } from './loyaltyStorage';

type SyncCallback = () => void;
type SyncStatusCallback = (status: SyncStatus) => void;

export interface SyncStatus {
  isOnline: boolean;
  lastSyncTime: string | null;
  pendingChanges: number;
  connectedDevices: number;
}

export type SyncEventType = 
  | 'SALES_UPDATE'
  | 'SUPPLIER_UPDATE'
  | 'PRODUCT_UPDATE'
  | 'ORDER_UPDATE'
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
}

// Conflict resolution: merge records by comparing updatedAt timestamps
const mergeRecords = <T extends { id: string; updatedAt?: string }>(
  local: T[],
  remote: T[]
): T[] => {
  const merged = new Map<string, T>();
  
  // Add all local records
  local.forEach(record => merged.set(record.id, record));
  
  // Merge remote records, keeping newer versions
  remote.forEach(remoteRecord => {
    const localRecord = merged.get(remoteRecord.id);
    
    if (!localRecord) {
      // New record from remote
      merged.set(remoteRecord.id, remoteRecord);
    } else {
      // Compare timestamps - keep the newer one
      const localTime = new Date(localRecord.updatedAt || '1970-01-01').getTime();
      const remoteTime = new Date(remoteRecord.updatedAt || '1970-01-01').getTime();
      
      if (remoteTime > localTime) {
        merged.set(remoteRecord.id, remoteRecord);
      }
    }
  });
  
  return Array.from(merged.values());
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

  constructor() {
    this.deviceId = this.getOrCreateDeviceId();
    this.initialize();
  }

  private getOrCreateDeviceId(): string {
    const storedId = localStorage.getItem('bazar-sahara-device-id');
    if (storedId) return storedId;
    
    const newId = `device-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;
    localStorage.setItem('bazar-sahara-device-id', newId);
    return newId;
  }

  private async initialize() {
    if (this.isInitialized) return;
    this.isInitialized = true;

    try {
      // Create a broadcast channel for real-time sync
      this.channel = supabase.channel('pos-sync', {
        config: {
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
        this.handleIncomingMessage(payload as SyncMessage);
      });

      // Subscribe to the channel
      const status = await this.channel.subscribe(async (status) => {
        if (status === 'SUBSCRIBED') {
          console.log('✅ Connected to real-time sync channel');
          this.status.isOnline = true;
          
          // Track presence
          await this.channel?.track({
            device_id: this.deviceId,
            online_at: new Date().toISOString(),
          });
          
          // Flush pending messages
          this.flushPendingMessages();
          this.notifyStatusChange();
        } else if (status === 'CLOSED' || status === 'CHANNEL_ERROR') {
          console.log('❌ Disconnected from real-time sync channel');
          this.status.isOnline = false;
          this.notifyStatusChange();
          
          // Attempt reconnection after delay
          setTimeout(() => this.reconnect(), 5000);
        }
      });
    } catch (error) {
      console.error('Failed to initialize real-time sync:', error);
      this.status.isOnline = false;
      this.notifyStatusChange();
    }
  }

  private async reconnect() {
    if (this.status.isOnline) return;
    
    console.log('🔄 Attempting to reconnect...');
    this.isInitialized = false;
    
    if (this.channel) {
      await supabase.removeChannel(this.channel);
      this.channel = null;
    }
    
    await this.initialize();
  }

  private handleIncomingMessage(message: SyncMessage) {
    // Ignore own messages
    if (message.senderId === this.deviceId) return;

    console.log('📥 Received sync message:', message.type);
    this.status.lastSyncTime = message.timestamp;

    switch (message.type) {
      case 'SALES_UPDATE':
        if (Array.isArray(message.data)) {
          const merged = mergeRecords(salesStorage.getAll(), message.data);
          salesStorage.save(merged);
        }
        break;
      case 'SUPPLIER_UPDATE':
        if (Array.isArray(message.data)) {
          const merged = mergeRecords(supplierStorage.getAll(), message.data);
          supplierStorage.save(merged);
        }
        break;
      case 'PRODUCT_UPDATE':
        if (Array.isArray(message.data)) {
          const merged = mergeRecords(productStorage.getAll(), message.data);
          productStorage.save(merged);
        }
        break;
      case 'ORDER_UPDATE':
        if (Array.isArray(message.data)) {
          const merged = mergeRecords(orderStorage.getAll(), message.data);
          orderStorage.save(merged);
        }
        break;
      case 'CUSTOMER_UPDATE':
        if (Array.isArray(message.data)) {
          const merged = mergeRecords(customerStorage.getAll(), message.data);
          customerStorage.save(merged);
        }
        break;
      case 'RETURN_UPDATE':
        if (Array.isArray(message.data)) {
          const merged = mergeRecords(returnStorage.getAll(), message.data);
          returnStorage.save(merged);
        }
        break;
      case 'STOCK_ADJUSTMENT_UPDATE':
        if (Array.isArray(message.data)) {
          const merged = mergeRecords(adjustmentStorage.getAll(), message.data);
          adjustmentStorage.save(merged);
        }
        break;
      case 'PURCHASE_ORDER_UPDATE':
        if (Array.isArray(message.data)) {
          const merged = mergeRecords(purchaseOrderStorage.getAll(), message.data);
          purchaseOrderStorage.save(merged);
        }
        break;
      case 'EXPENSE_UPDATE':
        if (Array.isArray(message.data)) {
          const merged = mergeRecords(expenseStorage.getAll(), message.data);
          expenseStorage.save(merged);
        }
        break;
      case 'EMPLOYEE_UPDATE':
        if (Array.isArray(message.data)) {
          const merged = mergeRecords(employeeStorage.getAll(), message.data);
          employeeStorage.save(merged);
        }
        break;
      case 'LOCATION_UPDATE':
        if (Array.isArray(message.data)) {
          const merged = mergeRecords(locationStorage.getAll(), message.data);
          locationStorage.save(merged);
        }
        break;
      case 'TRANSFER_UPDATE':
        if (Array.isArray(message.data)) {
          const merged = mergeRecords(transferStorage.getAll(), message.data);
          transferStorage.save(merged);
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
        this.applyFullSync(message.data);
        break;
      case 'DASHBOARD_REFRESH':
        // Just trigger callbacks
        break;
    }

    this.notifySyncComplete();
    this.notifyStatusChange();
  }

  private broadcast(type: SyncEventType, data: any) {
    const message: SyncMessage = {
      type,
      data,
      timestamp: new Date().toISOString(),
      senderId: this.deviceId,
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
      customers: customerStorage.getAll(),
      returns: returnStorage.getAll(),
      adjustments: adjustmentStorage.getAll(),
      purchaseOrders: purchaseOrderStorage.getAll(),
      expenses: expenseStorage.getAll(),
      employees: employeeStorage.getAll(),
      locations: locationStorage.getAll(),
      transfers: transferStorage.getAll(),
    };

    this.broadcast('FULL_SYNC_RESPONSE', fullData);
  }

  private applyFullSync(data: any) {
    console.log('📦 Applying full sync data with conflict resolution');
    
    // Merge with conflict resolution for each data type
    if (data.sales?.length) {
      salesStorage.save(mergeRecords(salesStorage.getAll(), data.sales));
    }
    if (data.suppliers?.length) {
      supplierStorage.save(mergeRecords(supplierStorage.getAll(), data.suppliers));
    }
    if (data.products?.length) {
      productStorage.save(mergeRecords(productStorage.getAll(), data.products));
    }
    if (data.orders?.length) {
      orderStorage.save(mergeRecords(orderStorage.getAll(), data.orders));
    }
    if (data.customers?.length) {
      customerStorage.save(mergeRecords(customerStorage.getAll(), data.customers));
    }
    if (data.returns?.length) {
      returnStorage.save(mergeRecords(returnStorage.getAll(), data.returns));
    }
    if (data.adjustments?.length) {
      adjustmentStorage.save(mergeRecords(adjustmentStorage.getAll(), data.adjustments));
    }
    if (data.purchaseOrders?.length) {
      purchaseOrderStorage.save(mergeRecords(purchaseOrderStorage.getAll(), data.purchaseOrders));
    }
    if (data.expenses?.length) {
      expenseStorage.save(mergeRecords(expenseStorage.getAll(), data.expenses));
    }
    if (data.employees?.length) {
      employeeStorage.save(mergeRecords(employeeStorage.getAll(), data.employees));
    }
    if (data.locations?.length) {
      locationStorage.save(mergeRecords(locationStorage.getAll(), data.locations));
    }
    if (data.transfers?.length) {
      transferStorage.save(mergeRecords(transferStorage.getAll(), data.transfers));
    }
    
    this.notifySyncComplete();
  }

  // Manual sync trigger - broadcasts all data to other devices
  public triggerManualSync() {
    console.log('🔄 Manual sync triggered');
    this.sendFullSync();
    this.broadcast('FULL_SYNC_REQUEST', {});
    this.status.lastSyncTime = new Date().toISOString();
    this.notifyStatusChange();
    this.notifySyncComplete();
  }

  // Public API for syncing specific data types
  public syncSales() {
    this.broadcast('SALES_UPDATE', salesStorage.getAll());
  }

  public syncSuppliers() {
    this.broadcast('SUPPLIER_UPDATE', supplierStorage.getAll());
  }

  public syncProducts() {
    this.broadcast('PRODUCT_UPDATE', productStorage.getAll());
  }

  public syncOrders() {
    this.broadcast('ORDER_UPDATE', orderStorage.getAll());
  }

  public syncCustomers() {
    this.broadcast('CUSTOMER_UPDATE', customerStorage.getAll());
  }

  public syncReturns() {
    this.broadcast('RETURN_UPDATE', returnStorage.getAll());
  }

  public syncStockAdjustments() {
    this.broadcast('STOCK_ADJUSTMENT_UPDATE', adjustmentStorage.getAll());
  }

  public syncPurchaseOrders() {
    this.broadcast('PURCHASE_ORDER_UPDATE', purchaseOrderStorage.getAll());
  }

  public syncExpenses() {
    this.broadcast('EXPENSE_UPDATE', expenseStorage.getAll());
  }

  public syncEmployees() {
    this.broadcast('EMPLOYEE_UPDATE', employeeStorage.getAll());
  }

  public syncLocations() {
    this.broadcast('LOCATION_UPDATE', locationStorage.getAll());
  }

  public syncTransfers() {
    this.broadcast('TRANSFER_UPDATE', transferStorage.getAll());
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
