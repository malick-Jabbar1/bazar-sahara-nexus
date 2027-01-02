/** Pure ESC/POS helpers: turn a rendered receipt picture into bytes an Epson-type thermal printer prints. */
export type ThermalPaper = "80mm" | "58mm";

/** Printable dots across the paper at 203 dpi (72 mm on 80 mm paper, 48 mm on 58 mm paper). */
export const PRINTER_DOTS: Record<ThermalPaper, number> = { "80mm": 576, "58mm": 384 };

const BAND_ROWS = 240;
const INIT = [0x1b, 0x40];
const FEED_3 = [0x1b, 0x64, 0x03];
const FEED_AND_CUT = [0x1d, 0x56, 0x42, 0x03];

export interface MonoImage { bytesPerRow: number; rows: number; data: Uint8Array }

/** Packs RGBA pixels into 1 bit per dot (1 = black). Transparent pixels count as white paper. */
export function toMonochrome(rgba: ArrayLike<number>, width: number, height: number, threshold = 160): MonoImage {
  if (!Number.isInteger(width) || !Number.isInteger(height) || width <= 0 || height <= 0) throw new Error("The receipt picture is empty.");
  if (rgba.length !== width * height * 4) throw new Error("The receipt picture is incomplete.");
  const bytesPerRow = Math.ceil(width / 8);
  const data = new Uint8Array(bytesPerRow * height);
  let lastInkRow = -1;
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const i = (y * width + x) * 4;
      const alpha = rgba[i + 3] / 255;
      const luminance = (0.299 * rgba[i] + 0.587 * rgba[i + 1] + 0.114 * rgba[i + 2]) * alpha + 255 * (1 - alpha);
      if (luminance < threshold) {
        data[y * bytesPerRow + (x >> 3)] |= 0x80 >> (x & 7);
        lastInkRow = y;
      }
    }
  }
  const rows = lastInkRow + 1; // blank paper below the last printed row is not sent
  return { bytesPerRow, rows, data: data.subarray(0, rows * bytesPerRow) };
}

/** Complete print job: reset, picture in bands, then feed (and cut when asked). */
export function buildReceiptJob(image: MonoImage, options: { cut: boolean }): Uint8Array {
  if (image.rows === 0) throw new Error("The receipt is blank, so nothing was sent to the printer.");
  if (image.bytesPerRow > 0xffff) throw new Error("The receipt is too wide for this printer.");
  const parts: number[][] = [INIT];
  const chunks: Uint8Array[] = [];
  for (let start = 0; start < image.rows; start += BAND_ROWS) {
    const rows = Math.min(BAND_ROWS, image.rows - start);
    parts.push([0x1d, 0x76, 0x30, 0x00, image.bytesPerRow & 0xff, image.bytesPerRow >> 8, rows & 0xff, rows >> 8]);
    chunks.push(image.data.subarray(start * image.bytesPerRow, (start + rows) * image.bytesPerRow));
  }
  const tail = options.cut ? FEED_AND_CUT : FEED_3;
  const total = parts.reduce((n, p) => n + p.length, 0) + chunks.reduce((n, c) => n + c.length, 0) + tail.length;
  const out = new Uint8Array(total);
  let offset = 0;
  out.set(parts[0], offset); offset += parts[0].length;
  chunks.forEach((chunk, index) => {
    out.set(parts[index + 1], offset); offset += parts[index + 1].length;
    out.set(chunk, offset); offset += chunk.length;
  });
  out.set(tail, offset);
  return out;
}

export function splitBytes(bytes: Uint8Array, size: number): Uint8Array[] {
  if (size <= 0) throw new Error("Invalid chunk size.");
  const out: Uint8Array[] = [];
  for (let i = 0; i < bytes.length; i += size) out.push(bytes.subarray(i, i + size));
  return out;
}
