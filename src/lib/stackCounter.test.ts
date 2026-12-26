import { describe, expect, it } from "vitest";
import { stackCount, stackInteger, transferredStack } from "./stackCounter";
import { packLine } from "./packCounter";

describe("verified warehouse stack counts", () => {
  it("calculates the owner's first image as 24 bags", () => {
    expect(stackCount({ mode: "grid", columns: 4, rows: 6 })).toEqual({ ok: true, count: 24, breakdown: "Front grid: 4 × 6 = 24 packs" });
  });
  it("calculates a confirmed complete truck block plus two loose bags as 62", () => {
    expect(stackCount({ mode: "truck", columns: 5, rows: 4, depth: 3, extras: 2 })).toMatchObject({ ok: true, count: 62 });
  });
  it("sums verified irregular layers to 15", () => {
    expect(stackCount({ mode: "layers", layers: [3, 2, 3, 3, 2, 2] })).toEqual({ ok: true, count: 15, breakdown: "Layers: 3 + 2 + 3 + 3 + 2 + 2 = 15 packs" });
  });
  it("allows no loose extras but rejects missing, negative or fractional dimensions", () => {
    expect(stackCount({ mode: "truck", columns: 5, rows: 4, depth: 3, extras: 0 })).toMatchObject({ ok: true, count: 60 });
    for (const depth of [undefined, 0, -1, 2.5, Infinity]) expect(stackCount({ mode: "truck", columns: 5, rows: 4, depth, extras: 0 }).ok).toBe(false);
    expect(stackCount({ mode: "grid", columns: 0, rows: 6 }).ok).toBe(false);
    expect(stackCount({ mode: "grid", columns: 1000000, rows: 2 }).ok).toBe(false);
    expect(stackCount({ mode: "truck", columns: 1, rows: 1, depth: 1, extras: -2 }).ok).toBe(false);
  });
  it("rejects empty, unfinished and fractional layer counts", () => {
    for (const layers of [[], [3, 0], [3, NaN], [2.5], [3, -1], Array(101).fill(1)]) expect(stackCount({ mode: "layers", layers }).ok).toBe(false);
  });
  it("does not turn blank or decimal drafts into integer counts", () => {
    expect(stackInteger(" 6 ")).toBe(6);
    for (const value of ["", " ", "2.5", "-1", "1e2", "3 bags"]) expect(stackInteger(value)).toBeNaN();
  });
  it("revalidates bill transfer and rejects tampered counts or malformed breakdowns", () => {
    const raw = JSON.stringify({ mode: "truck", columns: 5, rows: 4, depth: 3, extras: 2 });
    expect(transferredStack(raw, 62)).toMatchObject({ ok: true, count: 62 });
    expect(transferredStack(raw, 63)?.ok).toBe(false);
    expect(transferredStack("not json", 62)?.ok).toBe(false);
    expect(transferredStack(JSON.stringify({ mode: "layers", layers: [15, null] }), 15)?.ok).toBe(false);
    expect(transferredStack(undefined, 24)).toBeUndefined();
  });
  it("prices counted bags and rejects current stock shortages", () => {
    expect(packLine({ count: 62, pricePerPack: 50, packQuantity: 1, stock: 62, unit: "piece" })).toMatchObject({ ok: true, amount: 3100, quantity: 62 });
    expect(packLine({ count: 62, pricePerPack: 50, packQuantity: 1, stock: 61, unit: "piece" }).ok).toBe(false);
    expect(packLine({ count: 24, pricePerPack: 100, packQuantity: 0.5, stock: 12, unit: "kg" })).toMatchObject({ ok: true, quantity: 12, amount: 2400 });
    expect(packLine({ count: 15, pricePerPack: 50, packQuantity: 1, stock: NaN, unit: "piece" }).ok).toBe(false);
  });
});