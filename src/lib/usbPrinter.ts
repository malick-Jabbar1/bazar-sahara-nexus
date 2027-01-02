/** Direct USB (OTG) thermal printing through the browser's USB access. No print window and no extra app. */
import { splitBytes } from "./escpos";

const EPSON_VENDOR_ID = 0x04b8;
const PRINTER_CLASS = 7;
const CHUNK = 8192;

interface UsbEndpoint { endpointNumber: number; direction: "in" | "out"; type: string }
interface UsbAlternate { alternateSetting: number; interfaceClass: number; endpoints: UsbEndpoint[] }
interface UsbInterface { interfaceNumber: number; alternates: UsbAlternate[] }
interface UsbConfiguration { configurationValue: number; interfaces: UsbInterface[] }
export interface UsbPrinterDevice {
  vendorId: number;
  productName?: string | null;
  manufacturerName?: string | null;
  opened?: boolean;
  configuration?: UsbConfiguration | null;
  configurations: UsbConfiguration[];
  open(): Promise<void>;
  close(): Promise<void>;
  selectConfiguration(value: number): Promise<void>;
  claimInterface(n: number): Promise<void>;
  releaseInterface(n: number): Promise<void>;
  selectAlternateInterface(n: number, alt: number): Promise<void>;
  transferOut(endpoint: number, data: Uint8Array): Promise<{ status: string }>;
}
interface UsbApi {
  getDevices(): Promise<UsbPrinterDevice[]>;
  requestDevice(options: { filters: Array<Record<string, number>> }): Promise<UsbPrinterDevice>;
}

export interface PrinterRoute { configurationValue: number; interfaceNumber: number; alternateSetting: number; endpointNumber: number }

const usb = (): UsbApi | undefined => (typeof navigator === "undefined" ? undefined : (navigator as unknown as { usb?: UsbApi }).usb);

export const usbPrintingSupported = () => !!usb();

/** Where to send print data: a printer-class interface first, otherwise any interface that accepts bulk data. */
export function findPrinterRoute(device: Pick<UsbPrinterDevice, "configurations">): PrinterRoute | null {
  let fallback: PrinterRoute | null = null;
  for (const configuration of device.configurations ?? []) {
    for (const iface of configuration.interfaces ?? []) {
      for (const alternate of iface.alternates ?? []) {
        const endpoint = (alternate.endpoints ?? []).find((e) => e.direction === "out" && e.type === "bulk");
        if (!endpoint) continue;
        const route = { configurationValue: configuration.configurationValue, interfaceNumber: iface.interfaceNumber, alternateSetting: alternate.alternateSetting, endpointNumber: endpoint.endpointNumber };
        if (alternate.interfaceClass === PRINTER_CLASS) return route;
        fallback ??= route;
      }
    }
  }
  return fallback;
}

export const printerName = (device: Pick<UsbPrinterDevice, "productName" | "manufacturerName">) =>
  [device.manufacturerName, device.productName].filter(Boolean).join(" ").trim() || "USB printer";

/** A printer this device was already allowed to use, if it is plugged in. */
export async function pairedPrinter(): Promise<UsbPrinterDevice | null> {
  const api = usb();
  if (!api) return null;
  const devices = await api.getDevices();
  return devices.find((d) => findPrinterRoute(d)) ?? null;
}

/** Shows the browser's own printer chooser. Returns null when the cashier cancels it. */
export async function choosePrinter(): Promise<UsbPrinterDevice | null> {
  const api = usb();
  if (!api) throw new Error("Direct USB printing needs Chrome on Android or on a computer.");
  try {
    return await api.requestDevice({ filters: [{ classCode: PRINTER_CLASS }, { vendorId: EPSON_VENDOR_ID }] });
  } catch (error) {
    if ((error as { name?: string })?.name === "NotFoundError") return null;
    throw error;
  }
}

export async function sendToPrinter(device: UsbPrinterDevice, bytes: Uint8Array): Promise<void> {
  const route = findPrinterRoute(device);
  if (!route) throw new Error("This USB device does not accept print data.");
  let claimed = false;
  try {
    if (!device.opened) await device.open();
    if (device.configuration?.configurationValue !== route.configurationValue) await device.selectConfiguration(route.configurationValue);
    await device.claimInterface(route.interfaceNumber);
    claimed = true;
    if (route.alternateSetting !== 0) await device.selectAlternateInterface(route.interfaceNumber, route.alternateSetting);
    for (const chunk of splitBytes(bytes, CHUNK)) {
      const result = await device.transferOut(route.endpointNumber, chunk);
      if (result.status !== "ok") throw new Error("The printer stopped accepting data. Check paper and the cover, then try again.");
    }
  } finally {
    if (claimed) await device.releaseInterface(route.interfaceNumber).catch(() => undefined);
    await device.close().catch(() => undefined);
  }
}

/** Plain-language reason for a failed USB print. */
export function usbPrintProblem(error: unknown): string {
  const name = (error as { name?: string })?.name;
  const message = (error as { message?: string })?.message ?? "";
  if (name === "SecurityError" || /access denied|unable to claim/i.test(message))
    return "The printer is being used by another app or by this computer's printer driver. Close other printing apps, or use Print Receipt instead.";
  if (name === "NetworkError" || name === "NotFoundError" || /disconnected|transfer/i.test(message))
    return "The printer is not reachable. Check the OTG cable, that OTG is switched on in phone settings, and that the printer is on.";
  return message || "Could not print to the USB printer.";
}
