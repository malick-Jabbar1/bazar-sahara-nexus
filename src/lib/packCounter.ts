import { roundMoney } from "@/lib/unitConversions";

/** A counted pack on the photo; x and y are fractions (0–1) of its width and height. */
export interface PackMark { x: number; y: number; touching?: boolean }
export interface PackDetection { marks: PackMark[]; touching: number; note?: string }

const median = (values: number[]) => { const s = [...values].sort((a, b) => a - b); return s.length ? s[Math.floor(s.length / 2)] : 0; };

/**
 * Suggests where separate packs lie on a plain surface. It compares every pixel
 * with the colour around the photo's edge, so it is only ever a suggestion:
 * the cashier confirms or corrects the count before anything is billed.
 */
export function detectPacks(rgba: ArrayLike<number>, width: number, height: number): PackDetection {
  const n = width * height;
  if (width < 8 || height < 8 || rgba.length < n * 4) return { marks: [], touching: 0, note: "The photo could not be read. Try again." };
  const band = Math.max(1, Math.round(Math.min(width, height) * 0.03));
  const br: number[] = [], bg: number[] = [], bb: number[] = [];
  for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) {
    if (x >= band && y >= band && x < width - band && y < height - band) continue;
    const i = (y * width + x) * 4; br.push(rgba[i]); bg.push(rgba[i + 1]); bb.push(rgba[i + 2]);
  }
  const R = median(br), G = median(bg), B = median(bb);
  const dist = new Uint8Array(n);
  for (let p = 0, i = 0; p < n; p++, i += 4) dist[p] = Math.min(255, Math.round((Math.abs(rgba[i] - R) + Math.abs(rgba[i + 1] - G) + Math.abs(rgba[i + 2] - B)) / 3));
  const soft = new Uint8Array(n);
  for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) {
    let sum = 0, c = 0;
    for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
      const yy = y + dy, xx = x + dx;
      if (yy < 0 || xx < 0 || yy >= height || xx >= width) continue;
      sum += dist[yy * width + xx]; c++;
    }
    soft[y * width + x] = Math.round(sum / c);
  }
  // Otsu's threshold between surface and packs.
  const hist = new Array<number>(256).fill(0);
  for (let p = 0; p < n; p++) hist[soft[p]]++;
  let total = 0; for (let v = 0; v < 256; v++) total += v * hist[v];
  let wB = 0, sumB = 0, best = 0, threshold = 0, gap = 0;
  for (let v = 0; v < 256; v++) {
    wB += hist[v]; if (!wB) continue;
    const wF = n - wB; if (!wF) break;
    sumB += v * hist[v];
    const mB = sumB / wB, mF = (total - sumB) / wF, between = wB * wF * (mB - mF) ** 2;
    if (between > best) { best = between; threshold = v; gap = mF - mB; }
  }
  const unclear = { marks: [], touching: 0, note: "No separate packs were found. Lay the packs apart on a plain surface, or tap each pack on the photo." };
  if (gap < 20) return unclear;
  let mask = new Uint8Array(n), on = 0;
  const cut = Math.max(threshold, 12);
  for (let p = 0; p < n; p++) if (soft[p] > cut) { mask[p] = 1; on++; }
  if (on / n > 0.8) return unclear;
  // Shrink shapes slightly so thin bridges and specks do not join packs.
  for (let k = Math.max(1, Math.round(Math.min(width, height) / 120)); k > 0; k--) {
    const next = new Uint8Array(n);
    for (let y = 1; y < height - 1; y++) for (let x = 1; x < width - 1; x++) {
      const p = y * width + x;
      if (mask[p] && mask[p - 1] && mask[p + 1] && mask[p - width] && mask[p + width]) next[p] = 1;
    }
    mask = next;
  }
  const seen = new Uint8Array(n), stack = new Int32Array(n);
  const blobs: Array<{ area: number; x: number; y: number }> = [];
  for (let start = 0; start < n; start++) {
    if (!mask[start] || seen[start]) continue;
    let top = 0, area = 0, sx = 0, sy = 0;
    stack[top++] = start; seen[start] = 1;
    while (top) {
      const p = stack[--top], x = p % width, y = (p - x) / width;
      area++; sx += x; sy += y;
      if (x > 0 && mask[p - 1] && !seen[p - 1]) { seen[p - 1] = 1; stack[top++] = p - 1; }
      if (x < width - 1 && mask[p + 1] && !seen[p + 1]) { seen[p + 1] = 1; stack[top++] = p + 1; }
      if (y > 0 && mask[p - width] && !seen[p - width]) { seen[p - width] = 1; stack[top++] = p - width; }
      if (y < height - 1 && mask[p + width] && !seen[p + width]) { seen[p + width] = 1; stack[top++] = p + width; }
    }
    blobs.push({ area, x: (sx / area + 0.5) / width, y: (sy / area + 0.5) / height });
  }
  const sized = blobs.filter(b => b.area >= Math.max(6, n * 0.0015));
  if (!sized.length) return unclear;
  const typical = median(sized.map(b => b.area));
  const packs = sized.filter(b => b.area >= typical * 0.3);
  const marks = packs
    .map(b => ({ x: b.x, y: b.y, ...(b.area >= typical * 1.75 ? { touching: true } : {}) }))
    .sort((a, b) => Math.abs(a.y - b.y) > 0.06 ? a.y - b.y : a.x - b.x);
  const touching = marks.filter(m => m.touching).length;
  return { marks, touching, ...(touching ? { note: "Some packs look joined together. Separate them and count again, or tap the missing packs on the photo." } : {}) };
}

/** Tapping a mark removes it; tapping anywhere else adds one. */
export function tapMark(marks: PackMark[], x: number, y: number, radius = 0.06): PackMark[] {
  let nearest = -1, bestDistance = radius;
  marks.forEach((m, i) => { const d = Math.hypot(m.x - x, m.y - y); if (d <= bestDistance) { bestDistance = d; nearest = i; } });
  return nearest >= 0 ? marks.filter((_, i) => i !== nearest) : [...marks, { x, y }];
}

export interface PackLine { ok: boolean; error?: string; quantity: number; unitPrice: number; amount: number }

/** Amount for confirmed whole packs; stock stays in the product's own unit. */
export function packLine(input: { count: number; pricePerPack: number; packQuantity: number; stock: number; unit: string }): PackLine {
  const fail = (error: string): PackLine => ({ ok: false, error, quantity: 0, unitPrice: 0, amount: 0 });
  const { count, pricePerPack, packQuantity, stock, unit } = input;
  if (!Number.isSafeInteger(count) || count < 1 || count > 1_000_000) return fail("Enter a whole number of packs, from 1 to 1,000,000.");
  if (!Number.isFinite(pricePerPack) || pricePerPack <= 0) return fail("Enter a price per pack greater than zero.");
  if (!Number.isFinite(packQuantity) || packQuantity <= 0) return fail("Choose a valid pack size.");
  if (!Number.isFinite(stock) || stock < 0) return fail("Stock is unavailable. Refresh the product before billing.");
  const quantity = Math.round(count * packQuantity * 1e6) / 1e6;
  if (!Number.isFinite(quantity) || quantity <= 0 || !Number.isFinite(count * pricePerPack)) return fail("The pack quantity or amount is outside the supported range.");
  if (quantity > stock) return fail(`Only ${stock} ${unit} in stock.`);
  return { ok: true, quantity, unitPrice: pricePerPack / packQuantity, amount: roundMoney(count * pricePerPack) };
}
