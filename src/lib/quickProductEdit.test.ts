import { expect, it } from "vitest";
import { parseQuickProductEdit } from "./quickProductEdit";
it("preserves fractional stock and prices", () => expect(parseQuickProductEdit({ price: "120.50", cost: "0", stock: "0.25" })).toEqual({ price: 120.5, cost: 0, stock: 0.25 }));
it("rejects blank, invalid and negative product fields", () => { for (const d of [{ price: "0", cost: "0", stock: "0" }, { price: "1", cost: "-1", stock: "0" }, { price: "1", cost: "0", stock: "-1" }, { price: "", cost: "0", stock: "0" }, { price: "1", cost: "", stock: "0" }, { price: "1", cost: "0", stock: "" }, { price: "NaN", cost: "0", stock: "1" }]) expect(() => parseQuickProductEdit(d)).toThrow(); });
