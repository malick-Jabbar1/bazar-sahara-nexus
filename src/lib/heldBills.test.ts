import { storeDeviceStorage as localStorage, setActiveStoreId } from "@/lib/storeDeviceStorage";
setActiveStoreId("unit-test-store");
import { beforeEach, describe, expect, it } from "vitest";
import { buildHeldBill, heldBillStorage, resumeHeldBill } from "./heldBills";

const customer = { customerId: "", customerName: "", customerEmail: "", customerPhone: "" };
const item = (id: string, quantity: number, price: number) => ({ productId: id, productName: id, quantity, price, total: quantity * price });
const product = (id: string, stock: number, isActive = true) => ({ id, name: id, stock, isActive, unit: "kg" }) as any;
const now = "2027-01-02T09:00:00.000Z";

describe("holding a bill", () => {
  beforeEach(() => localStorage.clear());
  it("keeps the cart, customer, rates and subtotal exactly", () => {
    const bill = buildHeldBill({ label: "  Counter 2 ", items: [item("atta", 2, 150), item("oil", 1, 560)], customer: { ...customer, customerName: "Bilal" }, saleMode: "wholesale", discount: 5, notes: "n" }, "h1", now);
    expect(bill).toMatchObject({ label: "Counter 2", subtotal: 860, saleMode: "wholesale", discount: 5 });
    heldBillStorage.add(bill);
    expect(heldBillStorage.getAll()).toEqual([bill]);
    expect(() => heldBillStorage.add(bill)).toThrow(/already on hold/);
  });
  it("labels an unnamed bill with the customer, and refuses an empty or invalid cart", () => {
    expect(buildHeldBill({ items: [item("a", 1, 10)], customer: { ...customer, customerName: "Sana" }, saleMode: "retail", discount: 0, notes: "" }, "h", now).label).toBe("Sana");
    expect(() => buildHeldBill({ items: [], customer, saleMode: "retail", discount: 0, notes: "" }, "h", now)).toThrow(/at least one/);
    expect(() => buildHeldBill({ items: [item("a", 0, 10)], customer, saleMode: "retail", discount: 0, notes: "" }, "h", now)).toThrow();
  });
  it("rechecks stock on resume and reports lines that can no longer be sold", () => {
    const bill = buildHeldBill({ items: [item("atta", 2, 150), item("oil", 5, 560), item("gone", 1, 10), item("off", 1, 10)], customer, saleMode: "retail", discount: 0, notes: "" }, "h1", now);
    const result = resumeHeldBill(bill, [product("atta", 2), product("oil", 4), product("off", 9, false)]);
    expect(result.items.map(i => [i.productId, i.quantity, i.price, i.total])).toEqual([["atta", 2, 150, 300]]);
    expect(result.problems).toHaveLength(3);
    expect(result.problems[0]).toMatch(/oil: only 4 kg/);
  });
  it("discarding removes only that bill", () => {
    const a = buildHeldBill({ items: [item("a", 1, 10)], customer, saleMode: "retail", discount: 0, notes: "" }, "a", now);
    const b = buildHeldBill({ items: [item("b", 1, 10)], customer, saleMode: "retail", discount: 0, notes: "" }, "b", now);
    heldBillStorage.add(a); heldBillStorage.add(b); heldBillStorage.remove("a");
    expect(heldBillStorage.getAll().map(x => x.id)).toEqual(["b"]);
  });
});
