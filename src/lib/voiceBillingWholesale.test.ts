import { describe, expect, it } from "vitest";
import type { Product } from "@/types";
import { parseVoiceBill, parseVoiceTranscript } from "./voiceBilling";
import { DEFAULT_UNIT_CONVERSIONS, calculateBudgetQuantity, convertQuantity } from "./unitConversions";

const base = { minStock: 1, isActive: true, createdAt: "", updatedAt: "", category: "Grocery" };
const products: Product[] = [
  { ...base, id: "sugar", name: "Sugar", price: 1260, cost: 1000, sku: "S", stock: 500, unit: "kg" },
  { ...base, id: "almond", name: "Almond", price: 1200, cost: 900, sku: "A", stock: 50, unit: "kg" },
  { ...base, id: "oil", name: "Sultan Oil", price: 560, cost: 525, sku: "O", stock: 320, unit: "kg", packSize: 16 },
  { ...base, id: "mash", name: "Daal Mash", price: 1187.5, cost: 1000, sku: "M", stock: 400, unit: "kg" },
  { ...base, id: "eggs", name: "Eggs", price: 25, cost: 20, sku: "E", stock: 300, unit: "piece", translations: { ur: "انڈے" } },
  { ...base, id: "milk", name: "Fresh Milk", price: 220, cost: 180, sku: "MI", stock: 100, unit: "liter" },
];
const c = DEFAULT_UNIT_CONVERSIONS;

describe("budget billing", () => {
  it("sells Rs 100 of sugar at 1260/kg as about 79.37 g totalling exactly 100", () => {
    const r = parseVoiceTranscript("100 rupay ki cheeni", products, c);
    expect(r.status).toBe("ready");
    expect(r.quantity).toBeCloseTo(0.079365, 6);
    expect(r.lineTotal).toBe(100);
    expect(r.soldAs).toBe("Rs 100");
  });
  it("understands an Urdu-script budget request", () => {
    const r = parseVoiceTranscript("۱۰۰ روپے کی چینی", products, c);
    expect(r.lineTotal).toBe(100);
  });
  it("refuses budget billing for items sold per piece", () => {
    expect(parseVoiceTranscript("100 rupay ke anday", products, c).status).toBe("needs-confirmation");
    expect(calculateBudgetQuantity(100, 25, "piece")).toBeUndefined();
  });
});

describe("gram and traditional weights", () => {
  it("bills 60 g almonds at 1200/kg as 0.06 kg for 72", () => {
    const r = parseVoiceTranscript("60 gm badam", products, c);
    expect(r.quantity).toBe(0.06);
    expect(r.lineTotal).toBe(72);
  });
  it("converts pao, adha pao and chhatak", () => {
    expect(convertQuantity(1, "pao", "kg")).toBe(0.25);
    expect(parseVoiceTranscript("adha pao badam", products, c).lineTotal).toBe(150);
    expect(parseVoiceTranscript("1 chhatak badam", products, c).lineTotal).toBe(75);
  });
  it("bills 3 man daal mash at 47500 per man as 120 kg for 142500", () => {
    const r = parseVoiceTranscript("3 man daal mash", products, c);
    expect(r.quantity).toBe(120);
    expect(r.lineTotal).toBe(142500);
    expect(r.soldAs).toBe("3 maund");
  });
  it("reads a rate stated per man and a 47500/40 rate", () => {
    expect(parseVoiceTranscript("3 man daal mash rate 47500", products, c).lineTotal).toBe(142500);
    const slash = parseVoiceTranscript("daal mash 3 man 47500/40", products, c);
    expect(slash.price).toBe(1187.5);
    expect(slash.lineTotal).toBe(142500);
  });
});

describe("wholesale packs", () => {
  it("bills 2 packs of 16 kg Sultan oil at 8960 per pack as 32 kg for 17920", () => {
    const r = parseVoiceTranscript("2 pack sultan oil", products, c);
    expect(r.quantity).toBe(32);
    expect(r.lineTotal).toBe(17920);
    expect(parseVoiceTranscript("2 peti sultan oil rate 8960", products, c).lineTotal).toBe(17920);
  });
  it("asks for a pack size when the product has none", () => {
    expect(parseVoiceTranscript("2 pack daal mash", products, c).status).toBe("needs-confirmation");
  });
});

describe("multi-item voice bills", () => {
  it("splits a spoken list into separate ready lines", () => {
    const rs = parseVoiceBill("2 kilo cheeni, 1 darjan anday aur 100 rupay ka doodh", products, c);
    expect(rs.map((r) => r.product?.id)).toEqual(["sugar", "eggs", "milk"]);
    expect(rs.map((r) => r.lineTotal)).toEqual([2520, 300, 100]);
  });
  it("keeps a trailing rate with its item", () => {
    const rs = parseVoiceBill("Eggs 3 dozen, rate 330 per dozen", products, c);
    expect(rs).toHaveLength(1);
    expect(rs[0]?.lineTotal).toBe(990);
  });
  it("matches a product by its Urdu translation", () => {
    expect(parseVoiceTranscript("انڈے 6", products, c).product?.id).toBe("eggs");
  });
});
