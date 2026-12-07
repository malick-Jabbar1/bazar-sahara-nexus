import { describe, expect, it } from "vitest";
import { parseProductCsvUpdateRows, planProductCsvUpdates } from "./productCsvUpdates";
import type { Product } from "@/types";

const product: Product = {
  id: "product-1",
  name: "Basmati Rice",
  description: "Premium long-grain rice",
  category: "Rice",
  price: 180,
  cost: 150,
  sku: "KRY-RIC-001",
  stock: 12,
  minStock: 2,
  unit: "kg",
  isActive: false,
  createdAt: "2026-01-01T00:00:00.000Z",
  updatedAt: "2026-01-01T00:00:00.000Z",
};

describe("product CSV partial updates", () => {
  it("matches SKUs case-insensitively and only changes fields present in the file", () => {
    const rows = parseProductCsvUpdateRows([{ sku: "kry-ric-001", price: "245.50", qty: "30" }]);
    const [planned] = planProductCsvUpdates(rows, [product]);

    expect(planned.status).toBe("update");
    expect(planned.product?.id).toBe("product-1");
    expect(planned.updates).toEqual({ price: 245.5, stock: 30 });
    expect(planned.updates.cost).toBeUndefined();
    expect(planned.updates.isActive).toBeUndefined();
  });

  it("rejects non-positive prices and duplicate SKUs", () => {
    const rows = parseProductCsvUpdateRows([
      { sku: "KRY-RIC-001", price: "-2" },
      { sku: "kry-ric-001", price: "0" },
    ]);
    const planned = planProductCsvUpdates(rows, [product]);

    expect(planned[0]?.status).toBe("invalid");
    expect(planned[0]?.errors).toEqual([
      "price must be greater than zero",
    ]);
    expect(planned[1]?.status).toBe("invalid");
    expect(planned[1]?.errors).toEqual([
      "SKU appears more than once in this file",
      "price must be greater than zero",
    ]);
  });

  it("accepts fractional weighed stock and grocery units", () => {
    const [row] = parseProductCsvUpdateRows([{ sku: "KRY-RIC-001", qty: "0.5", minStock: "0.25", unit: "gram" }]);
    const [planned] = planProductCsvUpdates([row], [product]);

    expect(planned.status).toBe("update");
    expect(planned.updates).toEqual({ stock: 0.5, minStock: 0.25, unit: "gram" });
  });

  it("does not create products for SKUs that are not already in the catalog", () => {
    const rows = parseProductCsvUpdateRows([{ sku: "KRY-NEW-001", name: "New Item", price: "50", stock: "2" }]);
    const [planned] = planProductCsvUpdates(rows, [product]);

    expect(planned.status).toBe("not-found");
    expect(planned.product).toBeUndefined();
  });
});