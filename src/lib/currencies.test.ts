import { describe, expect, it } from "vitest";
import { formatCurrency } from "@/lib/currencies";

describe("formatCurrency", () => {
  it("formats Pakistani rupee totals with the configured currency", () => {
    expect(formatCurrency(1234.5, "PKR").replace(/\u00a0/g, " ")).toBe("PKR 1,234.50");
  });
});