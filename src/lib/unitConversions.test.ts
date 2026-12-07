import { describe, expect, it } from "vitest";
import { convertQuantity, convertUnitPrice } from "./unitConversions";

describe("Karyana unit conversions", () => {
  it("converts 500 grams to 0.5 kilograms", () => {
    expect(convertQuantity(500, "gram", "kg")).toBe(0.5);
  });

  it("converts three dozen to 36 pieces and keeps the spoken rate accurate", () => {
    const quantity = convertQuantity(3, "dozen", "piece");
    const pricePerPiece = convertUnitPrice(330, "dozen", "piece");
    expect(quantity).toBe(36);
    expect(pricePerPiece).toBe(27.5);
    expect((quantity ?? 0) * (pricePerPiece ?? 0)).toBe(990);
  });

  it("uses the store's configured packet conversion", () => {
    expect(convertQuantity(2, "packet", "piece", {
      dozenToPiece: 12,
      gramsPerKg: 1000,
      piecesPerPacket: 6,
    })).toBe(12);
  });

  it("does not guess a carton size that the store has not set", () => {
    expect(convertQuantity(1, "carton", "piece")).toBeUndefined();
  });
});