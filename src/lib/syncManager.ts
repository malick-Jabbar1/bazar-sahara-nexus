// Re-export from realtimeSync for backwards compatibility
import { realtimeSyncManager, useRealtimeSyncManager } from './realtimeSync';
import type { SyncStatus } from './realtimeSync';

export type { SyncStatus };

// Backwards compatible wrapper
export const syncManager = {
  syncSales: () => realtimeSyncManager.syncSales(),
  syncSuppliers: () => realtimeSyncManager.syncSuppliers(),
  syncSupplierLedger: () => realtimeSyncManager.syncSupplierLedger(),
  syncSalaryLedger: () => realtimeSyncManager.syncSalaryLedger(),
  syncProducts: () => realtimeSyncManager.syncProducts(),
  syncOrders: () => realtimeSyncManager.syncOrders(),
  syncCustomers: () => realtimeSyncManager.syncCustomers(),
  syncReturns: () => realtimeSyncManager.syncReturns(),
  syncStockAdjustments: () => realtimeSyncManager.syncStockAdjustments(),
  syncPurchaseOrders: () => realtimeSyncManager.syncPurchaseOrders(),
  syncExpenses: () => realtimeSyncManager.syncExpenses(),
  syncEmployees: () => realtimeSyncManager.syncEmployees(),
  syncLocations: () => realtimeSyncManager.syncLocations(),
  syncTransfers: () => realtimeSyncManager.syncTransfers(),
  requestDashboardRefresh: () => realtimeSyncManager.requestDashboardRefresh(),
  requestFullSync: () => realtimeSyncManager.requestFullSync(),
  onSync: (callback: () => void) => realtimeSyncManager.onSync(callback),
  onStatusChange: (callback: (status: SyncStatus) => void) => realtimeSyncManager.onStatusChange(callback),
  getStatus: () => realtimeSyncManager.getStatus(),
};

export const useSyncManager = useRealtimeSyncManager;
