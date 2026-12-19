import { describe, expect, it } from "vitest";
import { deleteProducts } from "./bulkProductDelete";

describe("deleting several products", () => {
  it("removes only the chosen products and leaves the rest", () => {
    let catalog = ["a", "b", "c", "d"];
    const result = deleteProducts(["a", "c", "a"], id => { const had = catalog.includes(id); catalog = catalog.filter(x => x !== id); return had; });
    expect(result).toEqual({ deleted: ["a", "c"], failed: [] });
    expect(catalog).toEqual(["b", "d"]);
  });
  it("reports products that could not be removed and continues with the others", () => {
    const result = deleteProducts(["a", "b", "c"], id => { if (id === "b") throw new Error("storage full"); return id !== "c"; });
    expect(result).toEqual({ deleted: ["a"], failed: ["b", "c"] });
  });
});
