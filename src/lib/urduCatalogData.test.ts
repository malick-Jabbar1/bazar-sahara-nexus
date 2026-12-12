import { describe, expect, it } from "vitest";
import { urduCatalog } from "./urduCatalogData";
import { isDivisibleUnit } from "./unitConversions";

describe("Urdu price list", () => {
  const rows = urduCatalog.flatMap((g) => g.items);
  it("sells packed items only as whole packs and loose items by weight", () => {
    for (const [, , unit, pack] of rows) {
      expect(isDivisibleUnit(unit as never)).toBe(pack === "");
    }
  });
  it("has a positive price and unique Urdu name for every item", () => {
    expect(new Set(rows.map((r) => r[0])).size).toBe(rows.length);
    rows.forEach((r) => expect(r[4]).toBeGreaterThan(0));
  });
});
