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
});