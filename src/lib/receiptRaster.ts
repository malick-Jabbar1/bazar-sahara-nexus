import { toCanvas } from "html-to-image";
import { buildReceiptJob, toMonochrome, PRINTER_DOTS, type ThermalPaper } from "./escpos";

/** Draws the on-screen receipt at the printer's dot width and returns the bytes to send. */
export async function receiptPrintJob(node: HTMLElement, paper: ThermalPaper, cut: boolean): Promise<Uint8Array> {
  const dots = PRINTER_DOTS[paper];
  const width = node.offsetWidth;
  if (!width) throw new Error("The receipt is not on screen yet. Try again.");
  const options = { pixelRatio: dots / width, backgroundColor: "#ffffff", style: { margin: "0" } };
  let drawn: HTMLCanvasElement;
  try {
    drawn = await toCanvas(node, options);
  } catch {
    // Web fonts cannot always be fetched with no internet; the device's own fonts still print.
    drawn = await toCanvas(node, { ...options, skipFonts: true });
  }
  const height = Math.max(1, Math.round((drawn.height * dots) / drawn.width));
  const canvas = document.createElement("canvas");
  canvas.width = dots;
  canvas.height = height;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("This browser could not prepare the receipt picture.");
  ctx.fillStyle = "#ffffff";
  ctx.fillRect(0, 0, dots, height);
  ctx.drawImage(drawn, 0, 0, dots, height);
  const pixels = ctx.getImageData(0, 0, dots, height);
  return buildReceiptJob(toMonochrome(pixels.data, dots, height), { cut });
}
