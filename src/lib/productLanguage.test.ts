import { describe, expect, it } from "vitest";
import { localizedName, matchesProductSearch } from "./productLanguage";
import { parseProductCsvUpdateRows, planProductCsvUpdates } from "./productCsvUpdates";
import type { Product } from "@/types";

const sugar = { name: "Sugar", sku: "S1", category: "Grocery", translations: { ur: "چینی" } };

describe("product languages", () => {
  it("shows the Urdu name when Urdu is selected", () => {
    expect(localizedName(sugar, "ur")).toBe("چینی");
  });
  it("falls back to the main name when a translation is missing", () => {
    expect(localizedName(sugar, "ar")).toBe("Sugar");
    expect(localizedName({ productName: "Rice" }, "fa")).toBe("Rice");
  });
  it("finds a product by any of its names", () => {
    expect(matchesProductSearch(sugar, "چینی")).toBe(true);
    expect(matchesProductSearch(sugar, "sug")).toBe(true);
    expect(matchesProductSearch(sugar, "rice")).toBe(false);
  });
  it("CSV updates merge new translations with existing ones and set pack size", () => {
    const product: Product = { id: "1", sku: "S1", name: "Sugar", translations: { ur: "چینی" }, category: "Grocery", price: 100, cost: 0, stock: 0, minStock: 0, unit: "kg", isActive: true, createdAt: "", updatedAt: "" };
    const rows = parseProductCsvUpdateRows([{ sku: "S1", name_ar: "سكر", pack_size: "50" }]);
    const [plan] = planProductCsvUpdates(rows, [product]);
    expect(plan?.updates.translations).toEqual({ ur: "چینی", ar: "سكر" });
    expect(plan?.updates.packSize).toBe(50);
  });
});

it('shows additional stored name languages without requiring a primary-name change', () => {
  expect(localizedName({name:'Sugar',translations:{fr:'Sucre'}},'fr')).toBe('Sucre');
});
