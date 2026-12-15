import { storeDeviceStorage as localStorage, setActiveStoreId } from "@/lib/storeDeviceStorage";
setActiveStoreId("unit-test-store");
import { describe, it, expect, beforeEach } from "vitest";
import { supplierStorage, migrateStorage } from "@/lib/storage";

const VERSION_KEY = "bazar-sahara-version";

/**
 * Verifies that the aggregate counts the Dashboard (and other surfaces) derive
 * from supplierStorage.getAll() update correctly after a 1.x → 2.0 migration.
 * We intentionally compute the same shape of stats the UI consumes (total /
 * active / inactive / by-country) so a regression in migration immediately
 * fails this test.
 */
function computeSupplierStats() {
  const all = supplierStorage.getAll();
  const active = all.filter((s) => s.isActive).length;
  const byCountry = all.reduce<Record<string, number>>((acc, s) => {
    acc[s.country] = (acc[s.country] ?? 0) + 1;
    return acc;
  }, {});
  return { total: all.length, active, inactive: all.length - active, byCountry };
}

describe("dashboard supplier stats after 1.x → 2.0 migration", () => {
  beforeEach(() => localStorage.clear());

  it("reflects migrated rows in total / active / by-country counts", () => {
    const legacy = [
      { name: "Legacy PK A", email: "a@x.com", phone: "1", country: "Pakistan" },
      { name: "Legacy PK B", email: "b@x.com", phone: "2", country: "Pakistan" },
      { id: "us-1", name: "Legacy US", email: "c@x.com", phone: "3", country: "USA", isActive: false },
    ];
    localStorage.setItem("suppliers", JSON.stringify(legacy));
    localStorage.setItem(VERSION_KEY, JSON.stringify("1.0.0"));

    migrateStorage();

    const stats = computeSupplierStats();
    expect(stats.total).toBe(3);
    expect(stats.active).toBe(2);
    expect(stats.inactive).toBe(1);
    expect(stats.byCountry).toEqual({ Pakistan: 2, USA: 1 });
  });

  it("updates again after a post-migration add / toggle / delete", () => {
    localStorage.setItem(
      "suppliers",
      JSON.stringify([{ name: "Seed", email: "s@x.com", phone: "1", country: "Pakistan" }]),
    );
    localStorage.setItem(VERSION_KEY, JSON.stringify("1.0.0"));
    migrateStorage();

    expect(computeSupplierStats().total).toBe(1);

    const added = supplierStorage.add({
      name: "New UK",
      email: "uk@x.com",
      phone: "9",
      country: "UK",
      currency: "GBP",
      paymentMethod: "bank",
      isActive: true,
    } as any);
    expect(computeSupplierStats()).toMatchObject({
      total: 2,
      active: 2,
      inactive: 0,
      byCountry: { Pakistan: 1, UK: 1 },
    });

    supplierStorage.toggleActive(added.id);
    expect(computeSupplierStats()).toMatchObject({ total: 2, active: 1, inactive: 1 });

    supplierStorage.delete(added.id);
    expect(computeSupplierStats()).toMatchObject({
      total: 1,
      active: 1,
      inactive: 0,
      byCountry: { Pakistan: 1 },
    });
  });

  it("does not double-count when migration runs twice", () => {
    localStorage.setItem(
      "suppliers",
      JSON.stringify([
        { name: "A", email: "a@x.com", phone: "1", country: "Pakistan" },
        { name: "B", email: "b@x.com", phone: "2", country: "USA" },
      ]),
    );
    localStorage.setItem(VERSION_KEY, JSON.stringify("1.0.0"));

    migrateStorage();
    migrateStorage();

    expect(computeSupplierStats().total).toBe(2);
  });
});
