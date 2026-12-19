import { describe, expect, it } from "vitest";
import { detectPacks, packLine, tapMark } from "./packCounter";

function photo(width: number, height: number, rects: Array<[number, number, number, number]>, colour = [200, 30, 30]) {
  const data = new Uint8ClampedArray(width * height * 4).fill(245);
  for (const [x0, y0, w, h] of rects) for (let y = y0; y < y0 + h; y++) for (let x = x0; x < x0 + w; x++) {
    const i = (y * width + x) * 4; data[i] = colour[0]; data[i + 1] = colour[1]; data[i + 2] = colour[2];
  }
  return data;
}

describe("camera pack counting", () => {
  it("counts packs laid apart on a plain surface and ignores specks", () => {
    const rects: Array<[number, number, number, number]> = [[20, 20, 36, 28], [80, 20, 36, 28], [140, 20, 36, 28], [20, 90, 36, 28], [80, 90, 36, 28], [140, 90, 36, 28], [100, 70, 2, 2]];
    const found = detectPacks(photo(200, 150, rects), 200, 150);
    expect(found.marks).toHaveLength(6);
    expect(found.touching).toBe(0);
    expect(found.marks[0].x).toBeCloseTo(38 / 200, 1);
    expect(found.marks[0].y).toBeCloseTo(34 / 150, 1);
  });
  it("warns instead of guessing when packs are joined", () => {
    const found = detectPacks(photo(200, 150, [[20, 20, 36, 28], [80, 20, 36, 28], [140, 20, 36, 28], [20, 90, 110, 28]]), 200, 150);
    expect(found.marks).toHaveLength(4);
    expect(found.touching).toBe(1);
    expect(found.note).toMatch(/joined/);
  });
  it("suggests nothing for an empty surface", () => {
    const found = detectPacks(photo(120, 90, []), 120, 90);
    expect(found.marks).toHaveLength(0);
    expect(found.note).toMatch(/No separate packs/);
  });
  it("lets the cashier remove a wrong mark or add a missed pack", () => {
    const marks = [{ x: 0.2, y: 0.2 }, { x: 0.6, y: 0.6 }];
    expect(tapMark(marks, 0.21, 0.19)).toEqual([{ x: 0.6, y: 0.6 }]);
    expect(tapMark(marks, 0.9, 0.1)).toHaveLength(3);
  });
});

describe("pack amount", () => {
  it("multiplies confirmed packs by the price per pack", () => {
    expect(packLine({ count: 8, pricePerPack: 50, packQuantity: 1, stock: 20, unit: "piece" })).toMatchObject({ ok: true, quantity: 8, unitPrice: 50, amount: 400 });
  });
  it("deducts weighed packs in the product's own unit", () => {
    expect(packLine({ count: 3, pricePerPack: 100, packQuantity: 0.25, stock: 5, unit: "kg" })).toMatchObject({ ok: true, quantity: 0.75, unitPrice: 400, amount: 300 });
  });
  it("rejects more packs than the stock, part packs and a zero price", () => {
    expect(packLine({ count: 9, pricePerPack: 50, packQuantity: 1, stock: 8, unit: "piece" }).ok).toBe(false);
    expect(packLine({ count: 2.5, pricePerPack: 50, packQuantity: 1, stock: 8, unit: "piece" }).ok).toBe(false);
    expect(packLine({ count: 0, pricePerPack: 50, packQuantity: 1, stock: 8, unit: "piece" }).ok).toBe(false);
    expect(packLine({ count: 2, pricePerPack: 0, packQuantity: 1, stock: 8, unit: "piece" }).ok).toBe(false);
  });
});
