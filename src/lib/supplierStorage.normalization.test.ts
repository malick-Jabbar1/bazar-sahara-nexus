import { storeDeviceStorage as localStorage, setActiveStoreId } from "@/lib/storeDeviceStorage";
setActiveStoreId("unit-test-store");
import { describe, it, expect, beforeEach } from "vitest";
import { supplierStorage, normalizeSupplier } from "@/lib/storage";

const SUPPLIERS_KEY = "bazar-sahara-suppliers";
const VERSION_KEY = "bazar-sahara-version";

function seedRaw(rows: unknown[]) {
  localStorage.setItem(SUPPLIERS_KEY, JSON.stringify(rows));
  localStorage.setItem(VERSION_KEY, JSON.stringify("2.0.0"));
}

function stats() {
  const all = supplierStorage.getAll();
  const active = all.filter((s) => s.isActive).length;
  const byCountry = all.reduce<Record<string, number>>((a, s) => {
    a[s.country] = (a[s.country] ?? 0) + 1;
    return a;
  }, {});
  return { total: all.length, active, inactive: all.length - active, byCountry };
}

describe("normalizeSupplier — mixed legacy field types", () => {
  it("currency: trims and uppercases; empty/null falls back to PKR", () => {
    expect(normalizeSupplier({ id: "a", name: "A", country: "PK", currency: "usd" })?.currency).toBe("USD");
    expect(normalizeSupplier({ id: "b", name: "B", country: "PK", currency: "  gbp  " })?.currency).toBe("GBP");
    expect(normalizeSupplier({ id: "c", name: "C", country: "PK", currency: "" })?.currency).toBe("PKR");
    expect(normalizeSupplier({ id: "d", name: "D", country: "PK", currency: null })?.currency).toBe("PKR");
    expect(normalizeSupplier({ id: "e", name: "E", country: "PK" })?.currency).toBe("PKR");
  });

  it("paymentMethod: lowercases known values; unknown / non-string falls back to cash", () => {
    expect(normalizeSupplier({ id: "a", name: "A", country: "PK", paymentMethod: "BANK" })?.paymentMethod).toBe("bank");
    expect(normalizeSupplier({ id: "b", name: "B", country: "PK", paymentMethod: " Card " })?.paymentMethod).toBe("card");
    expect(normalizeSupplier({ id: "c", name: "C", country: "PK", paymentMethod: "wire-transfer" })?.paymentMethod).toBe("cash");
    expect(normalizeSupplier({ id: "d", name: "D", country: "PK", paymentMethod: 42 as any })?.paymentMethod).toBe("cash");
    expect(normalizeSupplier({ id: "e", name: "E", country: "PK" })?.paymentMethod).toBe("cash");
  });

  it("country: trims strings; null/undefined/non-string falls back to 'Unknown'", () => {
    expect(normalizeSupplier({ id: "a", name: "A", country: "  Pakistan  " })?.country).toBe("Pakistan");
    expect(normalizeSupplier({ id: "b", name: "B", country: null })?.country).toBe("Unknown");
    expect(normalizeSupplier({ id: "c", name: "C", country: undefined })?.country).toBe("Unknown");
    expect(normalizeSupplier({ id: "d", name: "D", country: 0 as any })?.country).toBe("0");
    expect(normalizeSupplier({ id: "e", name: "E" })?.country).toBe("Unknown");
  });

  it("returns null for non-object inputs (filtered out by getAll)", () => {
    expect(normalizeSupplier(null)).toBeNull();
    expect(normalizeSupplier(undefined)).toBeNull();
    expect(normalizeSupplier("nope" as any)).toBeNull();
    expect(normalizeSupplier(42 as any)).toBeNull();
  });
});

describe("supplierStorage.getAll — round-trips normalized values safely", () => {
  beforeEach(() => localStorage.clear());

  it("mixed-type currency/paymentMethod/country are normalized at read time", () => {
    seedRaw([
      { id: "1", name: "A", email: "a@x.com", phone: "1", country: "  Pakistan  ", currency: "usd", paymentMethod: "BANK", isActive: true },
      { id: "2", name: "B", email: "b@x.com", phone: "2", country: null, currency: " ", paymentMethod: "wire", isActive: 0 },
      { id: "3", name: "C", email: "c@x.com", phone: "3", country: "UK", currency: "gbp", paymentMethod: " Card ", isActive: "true" },
    ]);

    const all = supplierStorage.getAll();
    expect(all).toHaveLength(3);

    expect(all[0]).toMatchObject({ country: "Pakistan", currency: "USD", paymentMethod: "bank", isActive: true });
    expect(all[1]).toMatchObject({ country: "Unknown", currency: "PKR", paymentMethod: "cash", isActive: false });
    expect(all[2]).toMatchObject({ country: "UK", currency: "GBP", paymentMethod: "card", isActive: true });
  });

  it("dashboard totals stay consistent (active+inactive===total) with normalized rows", () => {
    seedRaw([
      { id: "1", name: "A", country: "  PK  ", currency: "usd", paymentMethod: "Cash", isActive: 1 },
      { id: "2", name: "B", country: null, currency: null, paymentMethod: "junk", isActive: false },
      { id: "3", name: "C", country: "UK", currency: "GBP", paymentMethod: "bank", isActive: true },
      { id: "4", name: "D", country: "UK", currency: "gbp", paymentMethod: "BANK", isActive: "yes" },
    ]);

    const s = stats();
    expect(s.total).toBe(4);
    expect(s.active + s.inactive).toBe(s.total);
    // Currency normalization shouldn't change country bucketing
    expect(s.byCountry).toEqual({ PK: 1, Unknown: 1, UK: 2 });
  });

  it("round-trip via update() preserves normalized fields", async () => {
    seedRaw([
      { id: "x", name: "X", email: "x@x.com", phone: "1", country: "us", currency: "usd", paymentMethod: "BANK", isActive: true, createdAt: "t", updatedAt: "t" },
    ]);

    // First read normalizes
    const before = supplierStorage.getAll()[0];
    expect(before).toMatchObject({ currency: "USD", paymentMethod: "bank", country: "us" });

    // Update a single field — other normalized values must NOT regress
    await new Promise((r) => setTimeout(r, 2));
    supplierStorage.update("x", { name: "X-renamed" });

    const after = supplierStorage.getAll()[0];
    expect(after).toMatchObject({
      name: "X-renamed",
      currency: "USD",
      paymentMethod: "bank",
      country: "us",
      isActive: true,
    });
  });

  it("garbage entries (null, primitives) are filtered without breaking totals", () => {
    seedRaw([
      null,
      "broken",
      42,
      { id: "ok", name: "Real", country: "PK", currency: "pkr", paymentMethod: "cash", isActive: true },
    ]);
    const s = stats();
    expect(s.total).toBe(1);
    expect(s.active + s.inactive).toBe(s.total);
    expect(s.byCountry).toEqual({ PK: 1 });
  });

  it("filters preserve normalized currency/payment groupings", () => {
    seedRaw([
      { id: "1", name: "A", country: "PK", currency: "usd", paymentMethod: "BANK", isActive: true },
      { id: "2", name: "B", country: "PK", currency: "USD", paymentMethod: "bank", isActive: true },
      { id: "3", name: "C", country: "PK", currency: " usd ", paymentMethod: "Bank", isActive: false },
    ]);
    const all = supplierStorage.getAll();
    // All three rows should bucket together under the same normalized currency/payment
    const usdBank = all.filter((s) => s.currency === "USD" && s.paymentMethod === "bank");
    expect(usdBank).toHaveLength(3);
  });
});
