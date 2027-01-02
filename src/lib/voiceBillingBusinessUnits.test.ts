import { describe, expect, it } from "vitest";
import type { Product } from "@/types";
import { parseVoiceTranscript } from "./voiceBilling";
import { parseManualQuantity } from "./manualQuantityParser";
import { DEFAULT_UNIT_CONVERSIONS as c } from "./unitConversions";

const base = { minStock: 1, isActive: true, createdAt: "", updatedAt: "", category: "X", cost: 1, stock: 100000 };
const products: Product[] = [
  { ...base, id: "wire", name: "Binding Wire", price: 20, sku: "W", unit: "piece", packSize: 10 },
  { ...base, id: "cable", name: "Cable", price: 50, sku: "C", unit: "meter", packSize: 90 },
  { ...base, id: "cake", name: "Cake", price: 1000, sku: "K", unit: "kg" },
  { ...base, id: "cloth", name: "Cloth", price: 300, sku: "L", unit: "meter" },
  { ...base, id: "panadol", name: "Panadol", price: 5, sku: "P", unit: "tablet", packSize: 10 },
  { ...base, id: "sugar", name: "Sugar", price: 200, sku: "S", unit: "kg" },
];
const same = (spoken: string, typed: string, id: string) => {
  const voice = parseVoiceTranscript(spoken, products, c);
  const manual = parseManualQuantity(typed, products.find(p => p.id === id)!, c).value!;
  expect(voice.product?.id).toBe(id);
  expect(voice.quantity).toBeCloseTo(manual.quantity, 6);
  expect(voice.lineTotal).toBeCloseTo(manual.total, 2);
  return manual;
};
describe("voice and typed quantities agree for business units", () => {
  it("bills bundles, rolls and strips from the product's pack size", () => {
    expect(same("2 bundle binding wire", "2 bundle", "wire")).toMatchObject({ quantity: 20, total: 400 });
    expect(same("2 roll cable", "2 roll", "cable")).toMatchObject({ quantity: 180, total: 9000 });
    expect(same("2 strip panadol", "2 strip", "panadol")).toMatchObject({ quantity: 20, total: 100 });
  });
  it("reads pounds and gaz as weight and length, not liter or gram", () => {
    expect(same("2 lbs cake", "2 lbs", "cake").quantity).toBeCloseTo(0.90718474, 6);
    expect(same("2 gaz cloth", "2 gaz", "cloth").quantity).toBeCloseTo(1.8288, 6);
  });
  it("keeps existing kg, gram and pao speech unchanged", () => {
    expect(same("2 kg sugar", "2 kg", "sugar").quantity).toBe(2);
    expect(same("500 g sugar", "500 g", "sugar").quantity).toBe(0.5);
    expect(same("1 pao sugar", "1 pao", "sugar").quantity).toBe(0.25);
  });
});
