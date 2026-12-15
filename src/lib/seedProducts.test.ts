import { storeDeviceStorage as localStorage, setActiveStoreId } from "@/lib/storeDeviceStorage";
setActiveStoreId("unit-test-store");
import { beforeEach, describe, expect, it } from "vitest";
import { productStorage } from "@/lib/storage";
import { seedKaryanaProducts } from "@/lib/seedProducts";

describe("karyana starter catalog", () => {
  beforeEach(() => localStorage.clear());

  it("adds the catalog once and keeps products inactive until store values are entered", () => {
    const added = seedKaryanaProducts();
    const products = productStorage.getAll();

    expect(added).toBeGreaterThan(0);
    expect(products.length).toBe(added);
    expect(products.every((product) => product.sku.startsWith("KRY-") && product.price === 0 && product.stock === 0 && !product.isActive)).toBe(true);
    expect(new Set(products.map((product) => product.sku)).size).toBe(products.length);
    expect(seedKaryanaProducts()).toBe(0);
    expect(productStorage.getAll()).toHaveLength(added);
  });

  it("preserves a store's existing product values when its name is in the starter catalog", () => {
    productStorage.add({
      name: "Basmati Rice",
      description: "Shop listing",
      category: "Rice",
      price: 250,
      cost: 200,
      sku: "SHOP-RICE-1",
      stock: 7,
      minStock: 1,
      unit: "kg",
      isActive: true,
    });

    seedKaryanaProducts();
    const savedRice = productStorage.getAll().find((product) => product.name === "Basmati Rice");

    expect(savedRice?.sku).toBe("SHOP-RICE-1");
    expect(savedRice?.price).toBe(250);
    expect(savedRice?.stock).toBe(7);
  });
});