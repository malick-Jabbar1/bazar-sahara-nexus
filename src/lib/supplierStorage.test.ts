import { storeDeviceStorage as localStorage, setActiveStoreId } from "@/lib/storeDeviceStorage";
setActiveStoreId("unit-test-store");
import { describe, it, expect, beforeEach, vi } from "vitest";
import { supplierStorage, migrateStorage, storage, productStorage, tombstones } from "@/lib/storage";
import type { Supplier } from "@/types";

const SUPPLIERS_KEY = "bazar-sahara-suppliers";
const VERSION_KEY = "bazar-sahara-version";

function seed(suppliers: Partial<Supplier>[]) {
  localStorage.setItem(SUPPLIERS_KEY, JSON.stringify(suppliers));
  localStorage.setItem(VERSION_KEY, JSON.stringify("2.0.0"));
}

describe("supplierStorage", () => {
  beforeEach(() => localStorage.clear());

  it("getAll returns [] for empty storage", () => {
    expect(supplierStorage.getAll()).toEqual([]);
  });

  it("seeded entries are readable and counted", () => {
    seed([
      { id: "a", name: "A", email: "a@x.com", phone: "1", country: "PK", currency: "PKR", paymentMethod: "cash", isActive: true, createdAt: "", updatedAt: "" },
      { id: "b", name: "B", email: "b@x.com", phone: "2", country: "US", currency: "USD", paymentMethod: "bank", isActive: false, createdAt: "", updatedAt: "" },
    ]);
    const all = supplierStorage.getAll();
    expect(all).toHaveLength(2);
    expect(all.map((s) => s.name).sort()).toEqual(["A", "B"]);
  });

  it("add assigns id, createdAt, updatedAt and persists", () => {
    const created = supplierStorage.add({
      name: "New", email: "n@x.com", phone: "3", country: "PK",
      currency: "PKR", paymentMethod: "cash", isActive: true,
    } as any);
    expect(created.id).toBeTruthy();
    expect(created.createdAt).toBeTruthy();
    expect(created.updatedAt).toBeTruthy();
    expect(supplierStorage.getAll()).toHaveLength(1);
  });

  it("update mutates only the matched record and bumps updatedAt", async () => {
    const c = supplierStorage.add({ name: "X", email: "x@x.com", phone: "1", country: "PK", currency: "PKR", paymentMethod: "cash", isActive: true } as any);
    const before = c.updatedAt;
    await new Promise((r) => setTimeout(r, 5));
    const updated = supplierStorage.update(c.id, { name: "X2" });
    expect(updated?.name).toBe("X2");
    expect(updated?.updatedAt).not.toBe(before);
  });

  it("update returns null for unknown id", () => {
    expect(supplierStorage.update("nope", { name: "y" })).toBeNull();
  });

  it("delete removes and returns true; returns false when missing", () => {
    const c = supplierStorage.add({ name: "D", email: "d@x.com", phone: "1", country: "PK", currency: "PKR", paymentMethod: "cash", isActive: true } as any);
    expect(supplierStorage.delete(c.id)).toBe(true);
    expect(supplierStorage.delete(c.id)).toBe(false);
    expect(supplierStorage.getAll()).toHaveLength(0);
  });

  it("deletion unassigns products without changing inventory or prices", () => {
    seed([{ id: "s", name: "Supplier" }]);
    localStorage.setItem("bazar-sahara-products", JSON.stringify([{ id: "p", supplierId: "s", quantity: 12, price: 99 }, { id: "other", supplierId: "other" }]));
    expect(supplierStorage.delete("s")).toBe(true);
    expect(productStorage.getAll()[0]).toMatchObject({ id: "p", quantity: 12, price: 99 });
    expect(productStorage.getAll()[0].supplierId).toBeUndefined();
    expect(productStorage.getAll()[1].supplierId).toBe("other");
    expect(tombstones.has("s")).toBe(true);
  });

  it.each(["bazar-sahara-purchase-orders", "bazar-sahara-expenses"])("preserves suppliers with history in %s", key => {
    seed([{ id: "s", name: "Supplier", isActive: true }]);
    localStorage.setItem(key, JSON.stringify([{ id: "history", supplierId: "s" }]));
    expect(() => supplierStorage.delete("s")).toThrow("inactive");
    expect(tombstones.has("s")).toBe(false);
    expect(supplierStorage.update("s", { isActive: false })?.isActive).toBe(false);
    expect(JSON.parse(localStorage.getItem(key)!)).toHaveLength(1);
  });

  it.each(["bazar-sahara-suppliers", "bazar-sahara-products", "bazar-sahara-deletions"])("does not report success or lose records when %s cannot save", key => {
    seed([{ id: "s", name: "Supplier" }]);
    localStorage.setItem("bazar-sahara-products", JSON.stringify([{ id: "p", supplierId: "s", quantity: 12 }]));
    const original = storage.set;
    const mock = vi.spyOn(storage, "set").mockImplementation((k, value) => k === key ? false : original(k, value));
    try {
      expect(supplierStorage.delete("s")).toBe(false);
      expect(supplierStorage.getAll()).toHaveLength(1);
      expect(productStorage.getAll()[0].supplierId).toBe("s");
      expect(tombstones.has("s")).toBe(false);
    } finally { mock.mockRestore(); }
  });

  it("reports failed inactivity saves without changing status", () => {
    seed([{ id: "s", name: "Supplier", isActive: true }]);
    const mock = vi.spyOn(supplierStorage, "save").mockReturnValue(false);
    try {
      expect(() => supplierStorage.update("s", { isActive: false })).toThrow("saved");
      expect(supplierStorage.getAll()[0].isActive).toBe(true);
    } finally { mock.mockRestore(); }
  });

  it("toggleActive flips isActive", () => {
    const c = supplierStorage.add({ name: "T", email: "t@x.com", phone: "1", country: "PK", currency: "PKR", paymentMethod: "cash", isActive: true } as any);
    const t1 = supplierStorage.toggleActive(c.id);
    expect(t1?.isActive).toBe(false);
    const t2 = supplierStorage.toggleActive(c.id);
    expect(t2?.isActive).toBe(true);
  });

  it("gracefully ignores corrupt JSON", () => {
    localStorage.setItem(SUPPLIERS_KEY, "{not json");
    expect(supplierStorage.getAll()).toEqual([]);
  });
});

describe("migrateStorage 1.x → 2.0", () => {
  beforeEach(() => localStorage.clear());

  it("normalizes legacy records: fills id, currency, paymentMethod, isActive, timestamps", () => {
    const legacy = [
      { name: "Legacy A", email: "a@x.com", phone: "1", country: "PK" },
      { id: "preset", name: "Legacy B", email: "b@x.com", phone: "2", country: "US" },
    ];
    localStorage.setItem("suppliers", JSON.stringify(legacy));
    localStorage.setItem(VERSION_KEY, JSON.stringify("1.0.0"));

    migrateStorage();

    const all = supplierStorage.getAll();
    expect(all).toHaveLength(2);
    for (const s of all) {
      expect(s.id).toBeTruthy();
      expect(s.currency).toBe("PKR");
      expect(s.paymentMethod).toBe("cash");
      expect(s.isActive).toBe(true);
      expect(s.createdAt).toBeTruthy();
      expect(s.updatedAt).toBeTruthy();
    }
    expect(all.find((s) => s.id === "preset")).toBeTruthy();
  });

  it("removes the legacy `suppliers` key and bumps version to 2.0.0", () => {
    localStorage.setItem("suppliers", JSON.stringify([{ name: "X", email: "x@x.com", phone: "1", country: "PK" }]));
    localStorage.setItem(VERSION_KEY, JSON.stringify("1.0.0"));

    migrateStorage();

    expect(localStorage.getItem("suppliers")).toBeNull();
    expect(JSON.parse(localStorage.getItem(VERSION_KEY)!)).toBe("2.0.0");
  });

  it("is a no-op when version is already current", () => {
    seed([{ id: "z", name: "Z", email: "z@x.com", phone: "1", country: "PK", currency: "PKR", paymentMethod: "cash", isActive: true, createdAt: "t", updatedAt: "t" }]);
    const before = localStorage.getItem(SUPPLIERS_KEY);
    migrateStorage();
    expect(localStorage.getItem(SUPPLIERS_KEY)).toBe(before);
  });

  it("preserves explicit values from legacy entries when present", () => {
    localStorage.setItem(
      "suppliers",
      JSON.stringify([{ id: "1", name: "L", email: "l@x.com", phone: "1", country: "UK", currency: "GBP", paymentMethod: "bank", isActive: false }]),
    );
    localStorage.setItem(VERSION_KEY, JSON.stringify("1.0.0"));
    migrateStorage();
    const [s] = supplierStorage.getAll();
    expect(s.currency).toBe("GBP");
    expect(s.paymentMethod).toBe("bank");
    expect(s.isActive).toBe(false);
  });
});

describe("storage primitives", () => {
  beforeEach(() => localStorage.clear());
  it("set/get round-trip preserves shape", () => {
    storage.set("k", { a: 1, b: [2, 3] });
    expect(storage.get("k", null)).toEqual({ a: 1, b: [2, 3] });
  });
  it("get returns default when missing", () => {
    expect(storage.get("missing", "fallback")).toBe("fallback");
  });
});
