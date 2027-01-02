import { useEffect } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { customerStorage, orderStorage, productStorage, supplierStorage, settingsStorage, returnStorage, purchaseOrderStorage } from '@/lib/storage';
import { receivableStorage } from '@/lib/receivableStorage';
import { supplierPayableStorage } from '@/lib/supplierPayableStorage';
import { realtimeSyncManager } from '@/lib/realtimeSync';
export function useReportData() {
  const client = useQueryClient();
  useEffect(() => {
    const refresh = () => { void client.invalidateQueries({ queryKey: ['report-data'] }); };
    const events = ['storage', 'focus', 'receivables-changed', 'supplier-ledger-changed'];
    events.forEach(e => window.addEventListener(e, refresh));
    const off = realtimeSyncManager.onSync(refresh);
    return () => { events.forEach(e => window.removeEventListener(e, refresh)); off(); };
  }, [client]);
  return useQuery({ networkMode: 'always', queryKey: ['report-data'], queryFn: () => ({ customers: customerStorage.getAll(), orders: orderStorage.getAll(), financialOrders: receivableStorage.getOrders(), payments: receivableStorage.getAll(), products: productStorage.getAll(), suppliers: supplierStorage.getAll(), entries: supplierPayableStorage.getAll(), purchases: purchaseOrderStorage.getAll(), returns: returnStorage.getAll(), settings: settingsStorage.get() }), refetchInterval: 5000 });
}
