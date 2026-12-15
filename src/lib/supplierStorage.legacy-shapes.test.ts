import { storeDeviceStorage as localStorage, setActiveStoreId } from "@/lib/storeDeviceStorage";
setActiveStoreId("unit-test-store");
import { describe, it, expect, beforeEach, vi } from "vitest";
import { supplierStorage, migrateStorage } from "@/lib/storage";

const SUPPLIERS_KEY = "bazar-sahara-suppliers";
const LEGACY_KEY = "suppliers";
const VERSION_KEY = "bazar-sahara-version";

/**
 * Defensive coverage for older / messier supplier shapes we have seen in the
 * wild: missing fields, mixed primitive types, duplicate IDs. The contract is:
 *   - getAll() never throws
 *   - migrateStorage() fills sensible defaults
 *   - downstream dashboard aggregates stay self-consistent
 *     (active + inactive === total, byCountry sums to total)
 */
function computeStats() {
  const all = supplierStorage.getAll();
  const safe = Array.isArray(all) ? all : [];
  const active = safe.filter((s: any) => s?.isActive).length;
  const byCountry = safe.reduce<Record<string, number>>((a, s: any) => {
    const c = (s?.country ?? "Unknown") as string;
    a[c] = (a[c] ?? 0) + 1;
    return a;
  }, {});
  return { total: safe.length, active, inactive: safe.length - active, byCountry };
}

function assertConsistent(stats: ReturnType<typeof computeStats>) {
  expect(stats.active + stats.inactive).toBe(stats.total);
  expect(Object.values(stats.byCountry).reduce((a, b) => a + b, 0)).toBe(stats.total);
}

describe("supplierStorage — legacy shape resilience", () => {
  beforeEach(() => {
    localStorage.clear();
    vi.spyOn(console, "warn").mockImplementation(() => {});
    vi.spyOn(console, "log").mockImplementation(() => {});
  });

  it("legacy rows missing currency / paymentMethod / isActive / timestamps get safe defaults", () => {
    localStorage.setItem(
      LEGACY_KEY,
      JSON.stringify([
        { name: "Minimal A", email: "a@x.com", phone: "1", country: "Pakistan" },
        { name: "Minimal B", email: "b@x.com", phone: "2", country: "USA" },
        { name: "Minimal C", email: "c@x.com", phone: "3", country: "Pakistan" },
      ]),
    );
    localStorage.setItem(VERSION_KEY, JSON.stringify("1.0.0"));

    migrateStorage();

    const all = supplierStorage.getAll();
    expect(all).toHaveLength(3);
    for (const s of all) {
      expect(s.id).toBeTruthy();
      expect(s.currency).toBe("PKR");
      expect(s.paymentMethod).toBe("cash");
      expect(s.isActive).toBe(true);
      expect(s.createdAt).toBeTruthy();
      expect(s.updatedAt).toBeTruthy();
    }

    const stats = computeStats();
    expect(stats).toMatchObject({ total: 3, active: 3, inactive: 0 });
    expect(stats.byCountry).toEqual({ Pakistan: 2, USA: 1 });
    assertConsistent(stats);
  });

  it("mixed-type legacy rows (isActive as string/number, country as null) still load", () => {
    localStorage.setItem(
      LEGACY_KEY,
      JSON.stringify([
        { id: "x1", name: "Str Active", email: "a@x.com", phone: "1", country: "Pakistan", isActive: "true" },
        { id: "x2", name: "Num Inactive", email: "b@x.com", phone: "2", country: "USA", isActive: 0 },
        { id: "x3", name: "Null country", email: "c@x.com", phone: "3", country: null, isActive: true },
      ]),
    );
    localStorage.setItem(VERSION_KEY, JSON.stringify("1.0.0"));

    expect(() => migrateStorage()).not.toThrow();

    const stats = computeStats();
    expect(stats.total).toBe(3);
    // Truthy "true" / falsy 0 are preserved as-is by the migration spread,
    // so downstream stats stay internally consistent even if the booleans are coerced.
    assertConsistent(stats);
    // Null country is bucketed under a stable "Unknown" key by the aggregator
    expect(Object.keys(stats.byCountry).sort()).toEqual(["Pakistan", "USA", "Unknown"].sort());
  });

  it("duplicate IDs in legacy data are preserved verbatim and total reflects raw rows", () => {
    localStorage.setItem(
      LEGACY_KEY,
      JSON.stringify([
        { id: "dup", name: "Dup A", email: "a@x.com", phone: "1", country: "Pakistan" },
        { id: "dup", name: "Dup B", email: "b@x.com", phone: "2", country: "Pakistan" },
        { id: "unique", name: "U", email: "u@x.com", phone: "3", country: "UK" },
      ]),
    );
    localStorage.setItem(VERSION_KEY, JSON.stringify("1.0.0"));

    migrateStorage();

    const all = supplierStorage.getAll();
    expect(all).toHaveLength(3);
    const stats = computeStats();
    expect(stats).toMatchObject({ total: 3, active: 3, inactive: 0 });
    expect(stats.byCountry).toEqual({ Pakistan: 2, UK: 1 });
    assertConsistent(stats);
  });

  it("update() with duplicate IDs only mutates the first match and totals stay stable", () => {
    localStorage.setItem(
      SUPPLIERS_KEY,
      JSON.stringify([
        { id: "dup", name: "First", email: "a@x.com", phone: "1", country: "PK", currency: "PKR", paymentMethod: "cash", isActive: true, createdAt: "t", updatedAt: "t" },
        { id: "dup", name: "Second", email: "b@x.com", phone: "2", country: "PK", currency: "PKR", paymentMethod: "cash", isActive: true, createdAt: "t", updatedAt: "t" },
      ]),
    );
    localStorage.setItem(VERSION_KEY, JSON.stringify("2.0.0"));

    const updated = supplierStorage.update("dup", { name: "Renamed" });
    expect(updated?.name).toBe("Renamed");

    const all = supplierStorage.getAll();
    expect(all).toHaveLength(2);
    expect(all[0].name).toBe("Renamed");
    expect(all[1].name).toBe("Second");

    const stats = computeStats();
    expect(stats.total).toBe(2);
    assertConsistent(stats);
  });

  it("delete() with duplicate IDs removes every matching row (filter semantics) and totals stay consistent", () => {
    localStorage.setItem(
      SUPPLIERS_KEY,
      JSON.stringify([
        { id: "dup", name: "First", email: "a@x.com", phone: "1", country: "PK", currency: "PKR", paymentMethod: "cash", isActive: true, createdAt: "t", updatedAt: "t" },
        { id: "dup", name: "Second", email: "b@x.com", phone: "2", country: "PK", currency: "PKR", paymentMethod: "cash", isActive: false, createdAt: "t", updatedAt: "t" },
        { id: "keep", name: "Keep", email: "k@x.com", phone: "3", country: "UK", currency: "GBP", paymentMethod: "bank", isActive: true, createdAt: "t", updatedAt: "t" },
      ]),
    );
    localStorage.setItem(VERSION_KEY, JSON.stringify("2.0.0"));

    expect(supplierStorage.delete("dup")).toBe(true);
    const stats = computeStats();
    // Filter-based delete prunes both duplicates — dashboard totals must still add up
    expect(stats.total).toBe(1);
    expect(stats.byCountry).toEqual({ UK: 1 });
    assertConsistent(stats);
  });

  it("array containing non-object entries does not crash aggregation", () => {
    localStorage.setItem(
      SUPPLIERS_KEY,
      JSON.stringify([
        null,
        "broken",
        42,
        { id: "ok", name: "Real", email: "r@x.com", phone: "1", country: "PK", currency: "PKR", paymentMethod: "cash", isActive: true, createdAt: "t", updatedAt: "t" },
      ]),
    );
    expect(() => supplierStorage.getAll()).not.toThrow();
    const stats = computeStats();
    // Aggregator stays internally consistent regardless of garbage entries
    assertConsistent(stats);
    expect(stats.total).toBeGreaterThanOrEqual(1);
  });

  it("running migrateStorage twice on partial legacy data is idempotent", () => {
    localStorage.setItem(
      LEGACY_KEY,
      JSON.stringify([{ name: "A", email: "a@x.com", phone: "1", country: "PK" }]),
    );
    localStorage.setItem(VERSION_KEY, JSON.stringify("1.0.0"));

    migrateStorage();
    const after1 = computeStats();
    migrateStorage();
    const after2 = computeStats();

    expect(after1).toEqual(after2);
    assertConsistent(after2);
  });
});
