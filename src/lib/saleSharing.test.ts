import { describe, it, expect } from 'vitest';
import { saleShareText, whatsappSaleLink, telegramSaleLink } from './saleSharing';
import type { Order } from '@/types';
const order: Order = { id:'1',orderNumber:'B-1',items:[{productId:'1',productName:'چینی',quantity:2,unit:'kg',price:100,total:200}],subtotal:200,tax:0,discount:0,total:200,paidAmount:50,dueAmount:150,status:'confirmed',paymentStatus:'partial',paymentMethod:'cash',createdAt:'2026-12-23',updatedAt:'2026-12-23' };
describe('sale sharing',()=>{
 it('keeps item totals and unpaid balance, without exposing local portal links',()=>{const s=saleShareText(order,'Samadia','PKR'); expect(s).toContain('Samadia');expect(s).toContain('چینی — 2 kg');expect(s).toContain('Amount received: PKR 50.00');expect(s).toContain('Receivable Amount: PKR 150.00');expect(s).not.toContain('/portal/');});
 it('normalizes a Pakistan phone and encodes Urdu',()=>{const u=new URL(whatsappSaleLink('چینی & 2kg','03007955184'));expect(u.pathname).toBe('/923007955184');expect(u.searchParams.get('text')).toBe('چینی & 2kg');});
 it('allows a walk-in recipient picker and text-only Telegram sharing',()=>{expect(new URL(whatsappSaleLink('Bill')).pathname).toBe('/');expect(new URL(telegramSaleLink('Bill & Urdu')).searchParams.get('text')).toBe('Bill & Urdu');});
});
