import { storeDeviceStorage as localStorage, setActiveStoreId } from "@/lib/storeDeviceStorage";
setActiveStoreId("unit-test-store");
import { beforeEach, describe, expect, it } from "vitest";
import { deleteSuppliers, planSupplierRemoval } from "./bulkSupplierDelete";
import { productStorage, supplierStorage } from "./storage";
import { supplierPayableStorage } from "./supplierPayableStorage";

describe("removing several suppliers", () => {
  it("keeps suppliers that have bills, payments, purchases or expenses", () => {
    expect(planSupplierRemoval(["a", "b", "c", "a"], id => id === "b")).toEqual({ removable: ["a", "c"], kept: ["b"] });
  });
  it("keeps a supplier when its history cannot be checked", () => {
    expect(planSupplierRemoval(["a"], () => { throw new Error("unreadable"); })).toEqual({ removable: [], kept: ["a"] });
  });
  it("reports failures and continues with the others", () => {
    const tried: string[] = [];
    const result = deleteSuppliers(["a", "b", "c"], id => id === "c", id => { tried.push(id); return id === "a"; });
    expect(result).toEqual({ deleted: ["a"], failed: ["b"], kept: ["c"] });
    expect(tried).toEqual(["a", "b"]);
  });
});

describe("removing several suppliers from store records", () => {
  beforeEach(() => localStorage.clear());
  const make = (name: string) => supplierStorage.add({ name, email: `${name}@x.com`, phone: "1", country: "PK", currency: "PKR", paymentMethod: "cash", isActive: true } as any);

  it("removes unused suppliers, unassigns their products and keeps one with a bill", () => {
    const unused = make("Unused"), linked = make("Linked"), billed = make("Billed");
    const product = productStorage.add({ name: "Rice", sku: "R1", price: 100, stock: 7, unit: "kg", category: "Grocery", isActive: true, supplierId: linked.id } as any);
    supplierPayableStorage.post([{ id: "bill1", supplierId: billed.id, supplierName: "Billed", currency: "PKR", type: "invoice", amount: 500, date: "2026-12-01", createdAt: "2026-12-01T00:00:00Z", reference: "B-1" }]);
    const result = deleteSuppliers([unused.id, linked.id, billed.id], supplierStorage.hasHistory, supplierStorage.delete);
    expect(result).toEqual({ deleted: [unused.id, linked.id], failed: [], kept: [billed.id] });
    expect(supplierStorage.getAll().map(s => s.name)).toEqual(["Billed"]);
    const saved = productStorage.getAll().find(p => p.id === product.id)!;
    expect(saved.supplierId).toBeUndefined();
    expect(saved.stock).toBe(7);
    expect(saved.price).toBe(100);
    expect(supplierPayableStorage.getAll()).toHaveLength(1);
  });
});
