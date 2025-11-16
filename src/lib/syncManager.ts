// Real-time sync manager for cross-device data synchronization
import { 
  websocketManager, 
  subscribeToWebSocket, 
  unsubscribeFromWebSocket,
  sendWebSocketMessage 
} from './websocket';
import {
  supplierStorage,
  salesStorage,
  productStorage,
  orderStorage,
  customerStorage,
  settingsStorage,
  adjustmentStorage,
  purchaseOrderStorage,
  expenseStorage
} from './storage';
import { employeeStorage } from './employeeStorage';
import type { WebSocketMessage } from '@/types';

type SyncCallback = () => void;
type SyncStatusCallback = (status: SyncStatus) => void;

export interface SyncStatus {
  isOnline: boolean;
  lastSyncTime: string | null;
  pendingChanges: number;
}

class SyncManager {
  private syncCallbacks = new Set<SyncCallback>();
  private statusCallbacks = new Set<SyncStatusCallback>();
  private status: SyncStatus = {
    isOnline: false,
    lastSyncTime: null,
    pendingChanges: 0
  };

  constructor() {
    this.initializeSync();
  }

  private initializeSync() {
    // Subscribe to all data update events
    subscribeToWebSocket('SALES_UPDATE', this.handleSalesUpdate);
    subscribeToWebSocket('SUPPLIER_UPDATE', this.handleSupplierUpdate);
    subscribeToWebSocket('PRODUCT_UPDATE', this.handleProductUpdate);
    subscribeToWebSocket('ORDER_UPDATE', this.handleOrderUpdate);
    subscribeToWebSocket('CUSTOMER_UPDATE', this.handleCustomerUpdate);
    subscribeToWebSocket('RETURN_UPDATE', this.handleReturnUpdate);
    subscribeToWebSocket('STOCK_ADJUSTMENT_UPDATE', this.handleStockAdjustmentUpdate);
    subscribeToWebSocket('PURCHASE_ORDER_UPDATE', this.handlePurchaseOrderUpdate);
    subscribeToWebSocket('EXPENSE_UPDATE', this.handleExpenseUpdate);
    subscribeToWebSocket('DASHBOARD_REFRESH', this.handleDashboardRefresh);

    // Monitor connection status
    this.monitorConnectionStatus();
  }

  private monitorConnectionStatus() {
    setInterval(() => {
      const wasOnline = this.status.isOnline;
      const isOnline = websocketManager.isConnected();
      
      if (wasOnline !== isOnline) {
        this.status.isOnline = isOnline;
        this.notifyStatusChange();
        
        if (isOnline) {
          console.log('🟢 Sync: Connected to real-time updates');
          this.syncAllData();
        } else {
          console.log('🔴 Sync: Operating in offline mode');
        }
      }
    }, 1000);
  }

  // Broadcast data changes to all connected devices
  private broadcastChange(type: WebSocketMessage['type'], data: any) {
    const message: WebSocketMessage = {
      type,
      data,
      timestamp: new Date().toISOString()
    };

    if (websocketManager.isConnected()) {
      sendWebSocketMessage(message);
      this.status.lastSyncTime = message.timestamp;
      this.notifyStatusChange();
    } else {
      this.status.pendingChanges++;
      this.notifyStatusChange();
    }
  }

  // Handle incoming updates from other devices
  private handleSalesUpdate = (message: WebSocketMessage) => {
    console.log('📥 Received sales update:', message.data);
    salesStorage.save(message.data);
    this.notifySyncComplete();
  };

  private handleSupplierUpdate = (message: WebSocketMessage) => {
    console.log('📥 Received supplier update:', message.data);
    supplierStorage.save(message.data);
    this.notifySyncComplete();
  };

  private handleProductUpdate = (message: WebSocketMessage) => {
    console.log('📥 Received product update:', message.data);
    productStorage.save(message.data);
    this.notifySyncComplete();
  };

  private handleOrderUpdate = (message: WebSocketMessage) => {
    console.log('📥 Received order update:', message.data);
    orderStorage.save(message.data);
    this.notifySyncComplete();
  };

  private handleCustomerUpdate = (message: WebSocketMessage) => {
    console.log('📥 Received customer update:', message.data);
    customerStorage.save(message.data);
    this.notifySyncComplete();
  };

  private handleReturnUpdate = (message: WebSocketMessage) => {
    console.log('📥 Received return update:', message.data);
    this.notifySyncComplete();
  };

  private handleStockAdjustmentUpdate = (message: WebSocketMessage) => {
    console.log('📥 Received stock adjustment update:', message.data);
    adjustmentStorage.save(message.data);
    this.notifySyncComplete();
  };

  private handlePurchaseOrderUpdate = (message: WebSocketMessage) => {
    console.log('📥 Received purchase order update:', message.data);
    purchaseOrderStorage.save(message.data);
    this.notifySyncComplete();
  };

  private handleExpenseUpdate = (message: WebSocketMessage) => {
    console.log('📥 Received expense update:', message.data);
    expenseStorage.save(message.data);
    this.notifySyncComplete();
  };

  private handleDashboardRefresh = () => {
    console.log('📥 Dashboard refresh requested');
    this.notifySyncComplete();
  };

  // Sync all data when coming back online
  private async syncAllData() {
    console.log('🔄 Syncing all data...');
    
    // Broadcast current state to other devices
    this.broadcastChange('SALES_UPDATE', salesStorage.getAll());
    this.broadcastChange('SUPPLIER_UPDATE', supplierStorage.getAll());
    this.broadcastChange('PRODUCT_UPDATE', productStorage.getAll());
    this.broadcastChange('ORDER_UPDATE', orderStorage.getAll());
    this.broadcastChange('CUSTOMER_UPDATE', customerStorage.getAll());
    
    this.status.pendingChanges = 0;
    this.notifyStatusChange();
  }

  // Public API for components to trigger sync
  public syncSales() {
    const sales = salesStorage.getAll();
    this.broadcastChange('SALES_UPDATE', sales);
  }

  public syncSuppliers() {
    const suppliers = supplierStorage.getAll();
    this.broadcastChange('SUPPLIER_UPDATE', suppliers);
  }

  public syncProducts() {
    const products = productStorage.getAll();
    this.broadcastChange('PRODUCT_UPDATE', products);
  }

  public syncOrders() {
    const orders = orderStorage.getAll();
    this.broadcastChange('ORDER_UPDATE', orders);
  }

  public syncCustomers() {
    const customers = customerStorage.getAll();
    this.broadcastChange('CUSTOMER_UPDATE', customers);
  }

  public syncStockAdjustments() {
    const adjustments = adjustmentStorage.getAll();
    this.broadcastChange('STOCK_ADJUSTMENT_UPDATE', adjustments);
  }

  public syncPurchaseOrders() {
    const purchaseOrders = purchaseOrderStorage.getAll();
    this.broadcastChange('PURCHASE_ORDER_UPDATE', purchaseOrders);
  }

  public syncExpenses() {
    const expenses = expenseStorage.getAll();
    this.broadcastChange('EXPENSE_UPDATE', expenses);
  }

  public syncEmployees() {
    const employees = employeeStorage.getAll();
    this.broadcastChange('EMPLOYEE_UPDATE', employees);
  }

  public requestDashboardRefresh() {
    this.broadcastChange('DASHBOARD_REFRESH', {});
  }

  // Subscribe to sync completion events
  public onSync(callback: SyncCallback) {
    this.syncCallbacks.add(callback);
    return () => this.syncCallbacks.delete(callback);
  }

  // Subscribe to status changes
  public onStatusChange(callback: SyncStatusCallback) {
    this.statusCallbacks.add(callback);
    // Immediately call with current status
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
}

// Singleton instance
export const syncManager = new SyncManager();

// Convenience hooks
export const useSyncManager = () => syncManager;
