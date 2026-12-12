import { describe, expect, it } from "vitest";
import { parseManualQuantity } from "./manualQuantityParser";

const kg = (price: number) => ({ unit: "kg" as const, price });
const ok = (r: ReturnType<typeof parseManualQuantity>) => { if (!r.ok) throw new Error(r.error); return r.value; };

describe("parseManualQuantity", () => {
  it("130 gm of Rs 1200/kg is 0.13 kg for Rs 156", () => {
    const v = ok(parseManualQuantity("130 gm", kg(1200)));
    expect(v.quantity).toBe(0.13); expect(v.total).toBe(156);
  });
  it("Rs 100 of Rs 1260/kg sugar locks total at 100", () => {
    const v = ok(parseManualQuantity("100 rs", kg(1260)));
    expect(v.mode).toBe("budget"); expect(v.total).toBe(100); expect(v.quantity).toBeCloseTo(0.079365, 5);
    expect(ok(parseManualQuantity("Rs 100", kg(1260))).total).toBe(100);
  });
  it("plain number uses the product unit", () => {
    expect(ok(parseManualQuantity("3", { unit: "piece", price: 140 })).total).toBe(420);
  });
  it("2 darzen of Rs 30/pc eggs is 24 pcs for 720", () => {
    const v = ok(parseManualQuantity("2 darzen", { unit: "piece", price: 30 }));
    expect(v.quantity).toBe(24); expect(v.total).toBe(720);
  });
  it("3 eggs of Rs 360/dozen is 0.25 dozen for 90", () => {
    const v = ok(parseManualQuantity("3 pcs", { unit: "dozen", price: 360 }));
    expect(v.quantity).toBe(0.25); expect(v.total).toBe(90);
  });
  it("Pao, adha pao, chhatak and Man convert to kg", () => {
    expect(ok(parseManualQuantity("1 pao", kg(280))).total).toBe(70);
    expect(ok(parseManualQuantity("adha pao", kg(2400))).total).toBe(300);
    expect(ok(parseManualQuantity("1 chhatak", kg(6400))).total).toBe(400);
    expect(ok(parseManualQuantity("3 man", kg(1187.5))).total).toBe(142500);
  });
  it("2 pack of a 16 kg oil pack is 32 kg", () => {
    expect(ok(parseManualQuantity("2 pack", { unit: "kg", price: 560, packSize: 16 })).total).toBe(17920);
  });
  it("rejects a rupee amount for piece items and half pieces", () => {
    expect(parseManualQuantity("Rs 100", { unit: "piece", price: 140 }).ok).toBe(false);
    expect(parseManualQuantity("0.5", { unit: "piece", price: 140 }).ok).toBe(false);
    expect(parseManualQuantity("0", kg(100)).ok).toBe(false);
  });
});

it('never turns a negative quantity into a positive purchase', () => {
  for (const text of ['-1 kg', '- 1 kg', '−۱ کلو']) expect(parseManualQuantity(text, kg(100)).ok).toBe(false);
});
