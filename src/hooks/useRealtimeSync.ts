import { useEffect, useCallback } from 'react';
import { realtimeSyncManager } from '@/lib/realtimeSync';

type SyncType = 
  | 'supplierLedger'
  | 'sales' 
  | 'suppliers' 
  | 'products' 
  | 'orders' 
  | 'customers' 
  | 'expenses' 
  | 'dashboard' 
  | 'employees' 
  | 'locations' 
  | 'transfers'
  | 'returns'
  | 'adjustments'
  | 'purchaseOrders'
  | 'coupons'
  | 'loyalty';

export const useRealtimeSync = (type: SyncType, onSync?: () => void) => {
  useEffect(() => {
    if (onSync) {
      const unsubscribe = realtimeSyncManager.onSync(onSync);
      return () => {
        unsubscribe();
      };
    }
  }, [onSync]);

  const triggerSync = useCallback(() => {
    switch (type) {
      case 'supplierLedger':
        realtimeSyncManager.syncSupplierLedger();
        break;
      case 'sales':
        realtimeSyncManager.syncSales();
        break;
      case 'suppliers':
        realtimeSyncManager.syncSuppliers();
        break;
      case 'products':
        realtimeSyncManager.syncProducts();
        break;
      case 'orders':
        realtimeSyncManager.syncOrders();
        break;
      case 'customers':
        realtimeSyncManager.syncCustomers();
        break;
      case 'expenses':
        realtimeSyncManager.syncExpenses();
        break;
      case 'dashboard':
        realtimeSyncManager.requestDashboardRefresh();
        break;
      case 'employees':
        realtimeSyncManager.syncEmployees();
        break;
      case 'locations':
        realtimeSyncManager.syncLocations();
        break;
      case 'transfers':
        realtimeSyncManager.syncTransfers();
        break;
      case 'returns':
        realtimeSyncManager.syncReturns();
        break;
      case 'adjustments':
        realtimeSyncManager.syncStockAdjustments();
        break;
      case 'purchaseOrders':
        realtimeSyncManager.syncPurchaseOrders();
        break;
      case 'coupons':
      case 'loyalty':
        realtimeSyncManager.requestDashboardRefresh();
        break;
    }
  }, [type]);

  return { triggerSync };
};
