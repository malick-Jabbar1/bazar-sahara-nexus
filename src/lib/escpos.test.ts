import { describe, expect, it, vi } from "vitest";
import { PRINTER_DOTS, buildReceiptJob, splitBytes, toMonochrome } from "./escpos";
import { findPrinterRoute, sendToPrinter, usbPrintProblem, type UsbPrinterDevice } from "./usbPrinter";

const px = (dark: boolean, alpha = 255) => (dark ? [0, 0, 0, alpha] : [255, 255, 255, alpha]);

describe("thermal receipt bytes", () => {
  it("uses 576 dots on 80 mm paper and 384 dots on 58 mm paper", () => {
    expect(PRINTER_DOTS).toEqual({ "80mm": 576, "58mm": 384 });
  });

  it("packs dark pixels as printed dots, left dot in the high bit", () => {
    const rgba = [...px(true), ...px(false), ...px(false), ...px(false), ...px(false), ...px(false), ...px(false), ...px(false), ...px(false), ...px(true)];
    const image = toMonochrome(rgba, 10, 1);
    expect(image.bytesPerRow).toBe(2);
    expect([...image.data]).toEqual([0b10000000, 0b01000000]);
  });

  it("treats transparent pixels as white paper and drops blank rows at the end", () => {
    const rgba = [...px(true), ...px(true, 0), ...px(false), ...px(false)];
    const image = toMonochrome(rgba, 2, 2);
    expect(image.rows).toBe(1);
    expect([...image.data]).toEqual([0b10000000]);
  });

  it("rejects a picture whose size does not match its pixels", () => {
    expect(() => toMonochrome([0, 0, 0, 255], 2, 1)).toThrow();
  });

  it("starts with a reset, sends the picture and cuts only when asked", () => {
    const image = toMonochrome([...px(true)], 1, 1);
    expect([...buildReceiptJob(image, { cut: true })]).toEqual([0x1b, 0x40, 0x1d, 0x76, 0x30, 0, 1, 0, 1, 0, 0x80, 0x1d, 0x56, 0x42, 3]);
    expect([...buildReceiptJob(image, { cut: false })].slice(-3)).toEqual([0x1b, 0x64, 3]);
  });

  it("splits a long receipt into bands without losing rows", () => {
    const rows = 500;
    const rgba = Array.from({ length: rows }, () => px(true)).flat();
    const job = buildReceiptJob(toMonochrome(rgba, 1, rows), { cut: false });
    const headers = 3 * 8; // 240 + 240 + 20 rows
    expect(job.length).toBe(2 + headers + rows + 3);
    expect([...job.slice(2, 10)]).toEqual([0x1d, 0x76, 0x30, 0, 1, 0, 240, 0]);
  });

  it("refuses to send a blank receipt", () => {
    expect(() => buildReceiptJob(toMonochrome([...px(false)], 1, 1), { cut: true })).toThrow(/blank/);
  });

  it("splits bytes into chunks in order", () => {
    expect(splitBytes(new Uint8Array([1, 2, 3, 4, 5]), 2).map((c) => [...c])).toEqual([[1, 2], [3, 4], [5]]);
  });
});

const config = (interfaces: unknown[]) => ({ configurationValue: 1, interfaces }) as UsbPrinterDevice["configurations"][number];
const iface = (n: number, cls: number, endpoints: unknown[]) => ({ interfaceNumber: n, alternates: [{ alternateSetting: 0, interfaceClass: cls, endpoints }] });

describe("USB printer", () => {
  it("prefers the printer interface over other interfaces", () => {
    const device = { configurations: [config([
      iface(0, 255, [{ endpointNumber: 2, direction: "out", type: "bulk" }]),
      iface(1, 7, [{ endpointNumber: 1, direction: "in", type: "bulk" }, { endpointNumber: 3, direction: "out", type: "bulk" }]),
    ])] };
    expect(findPrinterRoute(device)).toEqual({ configurationValue: 1, interfaceNumber: 1, alternateSetting: 0, endpointNumber: 3 });
  });

  it("finds nothing on a device that cannot receive data", () => {
    expect(findPrinterRoute({ configurations: [config([iface(0, 3, [{ endpointNumber: 1, direction: "in", type: "interrupt" }])])] })).toBeNull();
  });

  it("sends every byte and always releases the printer, even when it fails", async () => {
    const sent: number[] = [];
    const device = {
      opened: false, configuration: null, vendorId: 0x04b8,
      configurations: [config([iface(0, 7, [{ endpointNumber: 1, direction: "out", type: "bulk" }])])],
      open: vi.fn(async () => undefined), close: vi.fn(async () => undefined), selectConfiguration: vi.fn(async () => undefined),
      claimInterface: vi.fn(async () => undefined), releaseInterface: vi.fn(async () => undefined), selectAlternateInterface: vi.fn(async () => undefined),
      transferOut: vi.fn(async (_e: number, data: Uint8Array) => { sent.push(...data); return { status: "ok" }; }),
    } as unknown as UsbPrinterDevice;
    const bytes = new Uint8Array(20000).map((_, i) => i % 251);
    await sendToPrinter(device, bytes);
    expect(sent).toEqual([...bytes]);
    expect(device.selectConfiguration).toHaveBeenCalledWith(1);
    expect(device.releaseInterface).toHaveBeenCalledWith(0);
    expect(device.close).toHaveBeenCalledTimes(1);

    (device.transferOut as ReturnType<typeof vi.fn>).mockResolvedValueOnce({ status: "stall" });
    await expect(sendToPrinter(device, bytes)).rejects.toThrow(/stopped accepting/);
    expect(device.releaseInterface).toHaveBeenCalledTimes(2);
    expect(device.close).toHaveBeenCalledTimes(2);
  });

  it("explains a busy or unplugged printer in plain words", () => {
    expect(usbPrintProblem({ name: "SecurityError", message: "Access denied." })).toMatch(/another app/);
    expect(usbPrintProblem({ name: "NetworkError", message: "A transfer error has occurred." })).toMatch(/OTG cable/);
  });
});
