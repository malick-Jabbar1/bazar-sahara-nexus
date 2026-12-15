import { storeDeviceStorage as localStorage, setActiveStoreId } from "@/lib/storeDeviceStorage";
setActiveStoreId("unit-test-store");
import { describe, it, expect, beforeEach } from "vitest";
import {
  supplierStorage,
  normalizeSupplier,
  normalizeSupplierWithDiagnostics,
  getSupplierNormalizationReport,
} from "@/lib/storage";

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

describe("normalizeSupplier — extreme legacy inputs", () => {
  it("empty-string fields collapse to safe defaults", () => {
    const n = normalizeSupplier({
      id: "a",
      name: "",
      email: "",
      phone: "",
      address: "",
      country: "",
      currency: "",
      paymentMethod: "",
      isActive: "",
    });
    expect(n).toMatchObject({
      id: "a",
      name: "",
      country: "Unknown",
      currency: "PKR",
      paymentMethod: "cash",
      isActive: false,
    });
  });

  it("weird casing and whitespace collapse deterministically", () => {
    const variants = [" UsD ", "usd", "USD", "uSd"].map((c) =>
      normalizeSupplier({ id: "x", name: "X", country: "PK", currency: c })?.currency,
    );
    expect(new Set(variants)).toEqual(new Set(["USD"]));

    const pm = [" Bank ", "BANK", "bank", "bAnK"].map((p) =>
      normalizeSupplier({ id: "x", name: "X", country: "PK", paymentMethod: p })?.paymentMethod,
    );
    expect(new Set(pm)).toEqual(new Set(["bank"]));
  });

  it("null and undefined rows are filtered out by getAll without breaking totals", () => {
    seedRaw([null, undefined, false, 0, "", { id: "ok", name: "Real", country: "PK" }]);
    const s = stats();
    expect(s.total).toBe(1);
    expect(s.active + s.inactive).toBe(s.total);
    expect(s.byCountry).toEqual({ PK: 1 });
  });

  it("duplicate IDs with mixed-type fields all load and aggregate consistently", () => {
    seedRaw([
      { id: "dup", name: "A", country: "PK", currency: "usd", paymentMethod: "BANK", isActive: 1 },
      { id: "dup", name: "B", country: null, currency: "USD", paymentMethod: "bank", isActive: "true" },
      { id: "dup", name: "C", country: "  pk  ", currency: " usd ", paymentMethod: "Bank", isActive: 0 },
    ]);
    const all = supplierStorage.getAll();
    expect(all).toHaveLength(3);
    for (const s of all) {
      expect(s.currency).toBe("USD");
      expect(s.paymentMethod).toBe("bank");
    }
    const st = stats();
    expect(st.total).toBe(3);
    expect(st.active + st.inactive).toBe(st.total);
  });

  it("deeply malformed payload (object with prototype garbage) doesn't crash aggregation", () => {
    const weird = Object.create({ inherited: "danger" });
    weird.id = "w";
    weird.name = "Weird";
    weird.country = "PK";
    seedRaw([weird, { id: "ok", name: "OK", country: "UK" }]);
    expect(() => supplierStorage.getAll()).not.toThrow();
    const s = stats();
    expect(s.total).toBe(2);
    expect(s.active + s.inactive).toBe(s.total);
  });

  it("country given as boolean/array stringifies to a stable bucket", () => {
    expect(normalizeSupplier({ id: "a", name: "A", country: true as any })?.country).toBe("true");
    expect(normalizeSupplier({ id: "b", name: "B", country: [] as any })?.country).toBe("Unknown");
    expect(normalizeSupplier({ id: "c", name: "C", country: ["PK"] as any })?.country).toBe("PK");
  });

  it("paymentMethod with extra whitespace + unknown synonym falls back to cash", () => {
    expect(normalizeSupplier({ id: "a", name: "A", country: "PK", paymentMethod: "  wire transfer  " })?.paymentMethod).toBe("cash");
    expect(normalizeSupplier({ id: "b", name: "B", country: "PK", paymentMethod: "   " })?.paymentMethod).toBe("cash");
  });

  it("currency with numeric-looking content uppercases but keeps the original token", () => {
    expect(normalizeSupplier({ id: "a", name: "A", country: "PK", currency: "btc" })?.currency).toBe("BTC");
    expect(normalizeSupplier({ id: "b", name: "B", country: "PK", currency: " eur " })?.currency).toBe("EUR");
  });
});

describe("normalizeSupplierWithDiagnostics & getSupplierNormalizationReport", () => {
  beforeEach(() => localStorage.clear());

  it("reports each field that was coerced for a single row", () => {
    const { diagnostic } = normalizeSupplierWithDiagnostics({
      id: "x",
      name: "X",
      country: "  PK  ",
      currency: "usd",
      paymentMethod: "BANK",
      isActive: 1,
    });
    expect(diagnostic).not.toBeNull();
    const fields = diagnostic!.normalizedFields.map((f) => f.field).sort();
    expect(fields).toEqual(["country", "currency", "isActive", "paymentMethod"].sort());
  });

  it("returns null diagnostic when nothing needed normalizing", () => {
    const { diagnostic } = normalizeSupplierWithDiagnostics({
      id: "x",
      name: "X",
      country: "Pakistan",
      currency: "PKR",
      paymentMethod: "cash",
      isActive: true,
      createdAt: "t",
      updatedAt: "t",
    });
    expect(diagnostic).toBeNull();
  });

  it("getSupplierNormalizationReport surfaces only rows that changed", () => {
    seedRaw([
      { id: "1", name: "Clean", country: "PK", currency: "PKR", paymentMethod: "cash", isActive: true, createdAt: "t", updatedAt: "t" },
      { id: "2", name: "Dirty", country: "  uk  ", currency: "gbp", paymentMethod: "BANK", isActive: 1 },
    ]);
    const report = getSupplierNormalizationReport();
    expect(report).toHaveLength(1);
    expect(report[0].name).toBe("Dirty");
  });

  it("dashboard totals remain consistent after a pile of mixed extreme rows", () => {
    seedRaw([
      { id: "1", name: "A", country: "  PK  ", currency: "usd", paymentMethod: "Cash", isActive: 1 },
      { id: "2", name: "B", country: null, currency: "", paymentMethod: "junk", isActive: false },
      { id: "3", name: "C", country: "UK", currency: "GBP", paymentMethod: "bank", isActive: "true" },
      { id: "4", name: "D", country: "UK", currency: " gbp ", paymentMethod: "BANK", isActive: 0 },
      null,
      "broken",
      { id: "5", name: "E", country: ["PK"] as any, currency: "btc", paymentMethod: "card", isActive: true },
    ]);
    const s = stats();
    expect(s.total).toBe(5);
    expect(s.active + s.inactive).toBe(s.total);
    expect(Object.values(s.byCountry).reduce((a, b) => a + b, 0)).toBe(s.total);
  });
});
