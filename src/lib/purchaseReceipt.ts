import { productStorage, purchaseOrderStorage, supplierStorage } from "./storage";
import { supplierPayableStorage } from "./supplierPayableStorage";
import { planSupplierEntries, type SupplierEntry } from "./supplierPayables";
import type { PurchaseOrder, Product } from "@/types";

export function planPurchaseReceipt(po: PurchaseOrder, products: Product[]) {
  if (po.status === "received") throw new Error("This purchase has already been received.");
  if (po.status === "cancelled" || !po.items.length) throw new Error("This purchase cannot be received.");
  if (!Number.isFinite(po.total) || po.total < 0) throw new Error("Purchase total must be zero or more.");
  const quantities = new Map<string, number>();
  for (const item of po.items) {
    if (!Number.isFinite(item.quantity) || item.quantity <= 0 || !Number.isFinite(item.cost) || item.cost < 0) throw new Error("Every purchase quantity must be positive and cost nonnegative.");
    if (!products.some(p => p.id === item.productId)) throw new Error(`Product ${item.productName} no longer exists. Restore it before receiving this purchase.`);
    quantities.set(item.productId, (quantities.get(item.productId) ?? 0) + item.quantity);
  }
  return products.map(p => quantities.has(p.id) ? { ...p, stock: p.stock + quantities.get(p.id)!, updatedAt: new Date().toISOString() } : p);
}
/** One local commit with rollback; received status and source ID stop repeated stock/bill posting. */
export function receivePurchase(poId: string, billReference: string, dueDate?: string, createdBy?: string) {
  const beforePOs = purchaseOrderStorage.getAll(), beforeProducts = productStorage.getAll(), beforeLedger = supplierPayableStorage.getAll();
  const po = beforePOs.find(p => p.id === poId);
  if (!po) throw new Error("Purchase order not found.");
  const supplier = supplierStorage.getAll().find(s => s.id === po.supplierId);
  if (!supplier) throw new Error("Supplier not found.");
  const afterProducts = planPurchaseReceipt(po, beforeProducts);
  const now = new Date().toISOString();
  const entry: SupplierEntry = { id: `purchase-bill-${po.id}`, supplierId: supplier.id, supplierName: supplier.name, currency: supplier.currency, type: "invoice", amount: po.total, date: now.slice(0, 10), createdAt: now, reference: billReference, dueDate: dueDate || undefined, sourcePoId: po.id, createdBy };
  const afterLedger = po.total > 0 ? planSupplierEntries(beforeLedger, [entry]) : beforeLedger;
  const afterPOs = beforePOs.map(p => p.id === po.id ? { ...p, status: "received" as const, receivedDate: now, updatedAt: now } : p);
  if (!productStorage.save(afterProducts) || !purchaseOrderStorage.save(afterPOs) || !supplierPayableStorage.save(afterLedger)) {
    productStorage.save(beforeProducts); purchaseOrderStorage.save(beforePOs); supplierPayableStorage.save(beforeLedger);
    throw new Error("Could not save the receipt. Stock and supplier balance were not posted.");
  }
  window.dispatchEvent(new Event("supplier-ledger-changed"));
  return entry;
}
