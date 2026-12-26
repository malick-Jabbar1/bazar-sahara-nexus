/** Warehouse arithmetic only: measurements must be verified by the operator. */
export type StackMode = "grid" | "truck" | "layers";
export type StackCount = { ok: true; count: number; breakdown: string } | { ok: false; error: string };
const MAX_PACKS = 1_000_000;
const whole = (v: unknown, min: number): v is number => typeof v === "number" && Number.isSafeInteger(v) && v >= min && v <= MAX_PACKS;

export function stackCount(input: unknown): StackCount {
  const fail = (error: string): StackCount => ({ ok: false, error });
  if (!input || typeof input !== "object") return fail("Enter and verify the stack measurements.");
  const v = input as Record<string, unknown>;
  if (v.mode === "layers") {
    if (!Array.isArray(v.layers) || !v.layers.length || v.layers.length > 100 || !v.layers.every(n => whole(n, 1))) return fail("Enter a whole count of at least 1 for each layer (up to 100 layers).");
    const count = (v.layers as number[]).reduce((sum, n) => sum + n, 0);
    if (!whole(count, 1)) return fail("Total must not exceed 1,000,000 packs.");
    return { ok: true, count, breakdown: `Layers: ${v.layers.join(" + ")} = ${count} packs` };
  }
  if (v.mode !== "grid" && v.mode !== "truck") return fail("Choose a counting method.");
  if (!whole(v.columns, 1) || !whole(v.rows, 1)) return fail("Enter whole columns and layers, each at least 1.");
  if (v.mode === "truck" && (!whole(v.depth, 1) || !whole(v.extras, 0))) return fail("Enter whole depth rows (at least 1) and loose extras (0 or more).");
  const depth = v.mode === "truck" ? v.depth as number : 1;
  const extras = v.mode === "truck" ? v.extras as number : 0;
  const count = v.columns * v.rows * depth + extras;
  if (!whole(count, 1)) return fail("Total must not exceed 1,000,000 packs.");
  return { ok: true, count, breakdown: v.mode === "truck"
    ? `Truck block: ${v.columns} × ${v.rows} × ${depth} + ${extras} loose = ${count} packs`
    : `Front grid: ${v.columns} × ${v.rows} = ${count} packs` };
}

/** Reject blank, decimal, negative and exponent drafts instead of silently rounding. */
export const stackInteger = (text: string) => /^\d+$/.test(text.trim()) ? Number(text) : NaN;

/** Recompute transferred measurements; never trust a free-text invoice note. */
export function transferredStack(raw: string | undefined, count: number): StackCount | undefined {
  if (raw === undefined) return undefined;
  try {
    if (raw.length > 2500) return { ok: false, error: "Stack measurements are too long." };
    const result = stackCount(JSON.parse(raw));
    return result.ok && result.count !== count ? { ok: false, error: "Pack count does not match the stack measurements. Recheck the counter." } : result;
  } catch { return { ok: false, error: "Stack measurements could not be read. Recheck the counter." }; }
}