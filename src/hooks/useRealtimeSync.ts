import { useEffect, useCallback } from 'react';
import { syncManager } from '@/lib/syncManager';

type SyncType = 'sales' | 'suppliers' | 'products' | 'orders' | 'customers' | 'expenses' | 'dashboard' | 'employees' | 'locations' | 'transfers';

export const useRealtimeSync = (type: SyncType, onSync?: () => void) => {
  useEffect(() => {
    if (onSync) {
      const unsubscribe = syncManager.onSync(onSync);
      return () => {
        unsubscribe();
      };
    }
  }, [onSync]);

  const triggerSync = useCallback(() => {
    switch (type) {
      case 'sales':
        syncManager.syncSales();
        break;
      case 'suppliers':
        syncManager.syncSuppliers();
        break;
      case 'products':
        syncManager.syncProducts();
        break;
      case 'orders':
        syncManager.syncOrders();
        break;
      case 'customers':
        syncManager.syncCustomers();
        break;
      case 'expenses':
        syncManager.syncExpenses();
        break;
      case 'dashboard':
        syncManager.requestDashboardRefresh();
        break;
      case 'employees':
        syncManager.syncEmployees();
        break;
      case 'locations':
      case 'transfers':
        syncManager.requestDashboardRefresh();
        break;
    }
  }, [type]);

  return { triggerSync };
};
