import { Page } from "@playwright/test";

/**
 * Stable, known supplier fixtures keyed under the same localStorage key the
 * app uses (`bazar-sahara-suppliers`). Tests can rely on exact counts and
 * field values for filter/export assertions.
 */
export const SEED_SUPPLIERS = [
  {
    id: "seed-supplier-1",
    name: "Acme Pharma",
    email: "acme@example.com",
    phone: "+92 300 1111111",
    address: "1 Acme Rd",
    country: "Pakistan",
    currency: "PKR",
    paymentMethod: "cash",
    isActive: true,
    createdAt: "2024-01-01T00:00:00.000Z",
    updatedAt: "2024-01-01T00:00:00.000Z",
  },
  {
    id: "seed-supplier-2",
    name: "Beta Medical",
    email: "beta@example.com",
    phone: "+1 555 2222222",
    address: "2 Beta Ave",
    country: "USA",
    currency: "USD",
    paymentMethod: "bank",
    isActive: true,
    createdAt: "2024-01-02T00:00:00.000Z",
    updatedAt: "2024-01-02T00:00:00.000Z",
  },
  {
    id: "seed-supplier-3",
    name: "Gamma Devices",
    email: "gamma@example.com",
    phone: "+44 20 3333333",
    address: "3 Gamma Ln",
    country: "UK",
    currency: "GBP",
    paymentMethod: "card",
    isActive: false,
    createdAt: "2024-01-03T00:00:00.000Z",
    updatedAt: "2024-01-03T00:00:00.000Z",
  },
  {
    id: "seed-supplier-4",
    name: "Delta Diagnostics",
    email: "delta@example.com",
    phone: "+92 300 4444444",
    address: "4 Delta Blvd",
    country: "Pakistan",
    currency: "PKR",
    paymentMethod: "bank",
    isActive: true,
    createdAt: "2024-01-04T00:00:00.000Z",
    updatedAt: "2024-01-04T00:00:00.000Z",
  },
] as const;

export const SUPPLIERS_STORAGE_KEY = "bazar-sahara-suppliers";
export const STORAGE_VERSION_KEY = "bazar-sahara-version";

/**
 * Inject the known seed into localStorage BEFORE any app code runs.
 * Must be called after a `page.goto(...)` so an origin exists.
 */
export async function seedSuppliers(page: Page, suppliers: readonly unknown[] = SEED_SUPPLIERS) {
  await page.addInitScript(
    ({ key, vKey, data, onceKey }) => {
      try {
        // Seed only on the FIRST navigation of the context. Re-seeding on every
        // reload would wipe data the test just created and make persistence
        // assertions impossible.
        if (sessionStorage.getItem(onceKey)) return;
        sessionStorage.setItem(onceKey, "1");
        localStorage.setItem(key, JSON.stringify(data));
        localStorage.setItem(vKey, JSON.stringify("2.0.0"));
      } catch {}
    },
    {
      key: SUPPLIERS_STORAGE_KEY,
      vKey: STORAGE_VERSION_KEY,
      data: suppliers,
      onceKey: "__e2e_suppliers_seeded__",
    },
  );
}

/**
 * Wipe and re-seed in an already-loaded page (synchronously inside the page
 * context) and reload so the app re-reads localStorage from a clean baseline.
 *
 * Use this between tests that mutate suppliers (CRUD, realtime, dashboard
 * counts) so every spec starts from the SAME known set of rows regardless of
 * what previous tests left behind.
 */
export async function resetSuppliers(
  page: Page,
  suppliers: readonly unknown[] = SEED_SUPPLIERS,
  opts: { reload?: boolean } = { reload: true },
) {
  await page.evaluate(
    ({ key, vKey, data }) => {
      try {
        // Clear every related key so legacy/corrupt entries don't bleed in
        localStorage.removeItem("suppliers");
        localStorage.setItem(key, JSON.stringify(data));
        localStorage.setItem(vKey, JSON.stringify("2.0.0"));
        window.dispatchEvent(new StorageEvent("storage", { key }));
      } catch {}
    },
    { key: SUPPLIERS_STORAGE_KEY, vKey: STORAGE_VERSION_KEY, data: suppliers },
  );
  if (opts.reload) await page.reload();
}

/**
 * Convenience: install the seed BEFORE first navigation AND wire a
 * `test.beforeEach`-style reset on every subsequent navigation. Useful when
 * the same context is reused across multiple `page.goto` calls.
 */
export async function installSupplierSeed(page: Page, suppliers: readonly unknown[] = SEED_SUPPLIERS) {
  await page.addInitScript(
    ({ key, vKey, data }) => {
      try {
        // Always overwrite on every page load → deterministic per-test state
        localStorage.setItem(key, JSON.stringify(data));
        localStorage.setItem(vKey, JSON.stringify("2.0.0"));
        localStorage.removeItem("suppliers");
      } catch {}
    },
    { key: SUPPLIERS_STORAGE_KEY, vKey: STORAGE_VERSION_KEY, data: suppliers },
  );
}

/**
 * Inject a legacy 1.x supplier blob to verify the storage migration runs
 * without throwing and surfaces the rows in the Suppliers table.
 */
export async function seedLegacySuppliers(page: Page) {
  const legacy = [
    {
      id: "legacy-1",
      name: "Legacy One",
      email: "legacy1@example.com",
      phone: "000",
      address: "Legacy 1",
      country: "Pakistan",
      // Missing currency / paymentMethod / isActive — migration must fill defaults
    },
    {
      name: "Legacy Two", // also missing id
      email: "legacy2@example.com",
      phone: "001",
      address: "Legacy 2",
      country: "USA",
    },
  ];
  await page.addInitScript(
    ({ legacy }) => {
      try {
        localStorage.setItem("suppliers", JSON.stringify(legacy));
        localStorage.setItem("bazar-sahara-version", JSON.stringify("1.0.0"));
      } catch {}
    },
    { legacy },
  );
}
