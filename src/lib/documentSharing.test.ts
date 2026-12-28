import { describe, expect, it } from 'vitest';
import { receivableShareText, supplierShareText, purchaseShareText } from './documentSharing';
import type { PurchaseOrder, Supplier } from '@/types';
import type { CustomerReceivable } from './receivables';
describe('private document sharing text', () => {
  it('shares received money and receivable balance separately', () => {const t=receivableShareText({name:'Ali',billed:200,received:50,due:150,openBills:1} as CustomerReceivable,'Samadia','PKR');expect(t).toContain('Total received: PKR 50.00');expect(t).toContain('Receivable Amount: PKR 150.00');expect(t).not.toContain('http');});
  it('does not replace an unavailable supplier balance with zero', () => {expect(supplierShareText({name:'Supplier',currency:'PKR'} as Supplier,undefined,'Store')).toContain('unavailable');expect(supplierShareText({name:'Supplier',currency:'PKR'} as Supplier,75,'Store')).toContain('PKR 75.00');});
  it('shares order snapshots without marking payment or receipt', () => {const po={poNumber:'PO-1',supplierName:'S',status:'draft',createdAt:'2026-12-27',subtotal:100,tax:0,total:100,items:[{productId:'a',productName:'Rice',quantity:2,cost:50,total:100}]} as PurchaseOrder;const t=purchaseShareText(po,'Store','PKR',[]);expect(t).toContain('Total: PKR 100.00');expect(t).toContain('unit not recorded');expect(t).toContain('Status: draft');expect(po.status).toBe('draft');});
});
