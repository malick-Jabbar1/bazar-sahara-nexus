import { SaleShareActions } from "./SaleShareActions";
import { storeDeviceStorage } from "@/lib/storeDeviceStorage";
import { useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { Switch } from "@/components/ui/switch";
import { Label } from "@/components/ui/label";
import { receiptPrintJob } from "@/lib/receiptRaster";
import { choosePrinter, pairedPrinter, printerName, sendToPrinter, usbPrintProblem, usbPrintingSupported, type UsbPrinterDevice } from "@/lib/usbPrinter";
import { useProductLanguage } from "@/lib/productLanguage";
import { ProductLanguageSelect } from "@/components/products/ProductLanguageSelect";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useReactToPrint } from "react-to-print";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Receipt } from "./Receipt";
import { PremiumInvoice } from "./PremiumInvoice";
import { Order } from "@/types";
import { Printer, Usb } from "lucide-react";

interface PrintReceiptProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  order: Order;
}

export function PrintReceipt({ open, onOpenChange, order }: PrintReceiptProps) {
  const receiptRef = useRef<HTMLDivElement>(null);
  const [language] = useProductLanguage();
  const [paper, setPaper] = useState<"80mm" | "58mm" | "A4">(() => {
    const v = storeDeviceStorage.getItem("bazar-sahara-receipt-paper");
    return v === "58mm" || v === "A4" ? v : "80mm";
  });
  const premium = paper === "A4";
  const choosePaper = (value: "80mm" | "58mm" | "A4") => {
    setPaper(value);
    storeDeviceStorage.setItem("bazar-sahara-receipt-paper", value);
  };

  const usbSupported = usbPrintingSupported();
  const [usbPrinter, setUsbPrinter] = useState<UsbPrinterDevice | null>(null);
  const [usbBusy, setUsbBusy] = useState(false);
  const [cut, setCut] = useState(() => storeDeviceStorage.getItem("bazar-sahara-receipt-cut") !== "off");
  const chooseCut = (on: boolean) => {
    setCut(on);
    storeDeviceStorage.setItem("bazar-sahara-receipt-cut", on ? "on" : "off");
  };

  useEffect(() => {
    if (!open || !usbSupported) return;
    let active = true;
    pairedPrinter().then((device) => { if (active) setUsbPrinter(device); }).catch(() => undefined);
    return () => { active = false; };
  }, [open, usbSupported]);

  const printToUsb = async (pickAnother = false) => {
    if (usbBusy || paper === "A4") return;
    setUsbBusy(true);
    try {
      let device = pickAnother ? null : usbPrinter;
      if (!device) {
        device = await choosePrinter();
        if (!device) return; // chooser cancelled
        setUsbPrinter(device);
        if (pickAnother) { toast.success(`${printerName(device)} selected`); return; }
      }
      if (!receiptRef.current) throw new Error("The receipt is not on screen yet. Try again.");
      const job = await receiptPrintJob(receiptRef.current, paper, cut);
      await sendToPrinter(device, job);
      toast.success(`Receipt sent to ${printerName(device)}`);
    } catch (error) {
      toast.error(usbPrintProblem(error));
    } finally {
      setUsbBusy(false);
    }
  };

  const handlePrint = useReactToPrint({
    contentRef: receiptRef,
    documentTitle: `Receipt-${order.orderNumber}`,
    pageStyle: premium ? `
      @page { size: A4; margin: 8mm; }
      @media print { html, body { margin: 0; background: #fff; } * { -webkit-print-color-adjust: exact; print-color-adjust: exact; } }
    ` : `
      @page {
        size: ${paper} auto;
        margin: 0;
      }
      @media print {
        html, body { margin: 0; padding: 0; background: #fff; }
        * { color: #000 !important; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
        .receipt-print { max-width: ${paper}; width: ${paper}; margin: 0; }
      }
    `,
  });

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className={`${premium ? "max-w-4xl" : "max-w-md"} max-h-[85vh] overflow-y-auto`}>
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Printer className="h-5 w-5" />
            Print Receipt
          </DialogTitle>
          <DialogDescription>
            Preview and print receipt for order {order.orderNumber}
          </DialogDescription>
        </DialogHeader>

        <div className="flex flex-wrap gap-2">
          <ProductLanguageSelect className="min-h-10 w-[170px]" />
          <Select value={paper} onValueChange={(value) => choosePaper(value as "80mm" | "58mm" | "A4")}>
            <SelectTrigger className="min-h-10 w-[190px]" aria-label="Paper width"><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value="80mm">80 mm paper</SelectItem>
              <SelectItem value="58mm">58 mm paper</SelectItem>
              <SelectItem value="A4">Premium A4 invoice</SelectItem>
            </SelectContent>
          </Select>
        </div>
        {premium ? (
          <p className="text-xs text-muted-foreground">Print Receipt opens your device’s print window for any printer already set up on this device.</p>
        ) : usbSupported ? (
          <div className="space-y-2 rounded-lg border border-border/60 p-3 text-xs text-muted-foreground" data-testid="usb-printer-panel">
            <p><span className="font-semibold text-foreground">USB Printer</span> sends the receipt straight to an Epson-type thermal printer on a USB or OTG cable — no print window. <span className="font-semibold text-foreground">Print Receipt</span> opens your device’s print window for printers already set up on it.</p>
            <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
              <span data-testid="usb-printer-name">{usbPrinter ? `Printer: ${printerName(usbPrinter)}` : "No USB printer chosen yet"}</span>
              {usbPrinter && <Button type="button" variant="link" size="sm" className="h-auto p-0 text-xs" disabled={usbBusy} onClick={() => printToUsb(true)}>Change printer</Button>}
              <span className="flex items-center gap-2"><Switch id="receipt-cut" checked={cut} onCheckedChange={chooseCut} /><Label htmlFor="receipt-cut" className="text-xs">Cut paper after printing</Label></span>
            </div>
          </div>
        ) : (
          <p className="text-xs text-muted-foreground">Print Receipt opens your device’s print window for printers already set up on it. Printing straight to a USB or OTG thermal printer needs Chrome on Android or on a computer.</p>
        )}
        <div className="border rounded-lg p-2 bg-white overflow-auto max-h-[50vh]">
          {premium ? (
            <PremiumInvoice ref={receiptRef} order={order} language={language} />
          ) : (
            <div style={{ maxWidth: paper }} className="mx-auto">
              <Receipt ref={receiptRef} order={order} language={language} />
            </div>
          )}
        </div>

        <DialogFooter className="flex-wrap gap-2">
          <SaleShareActions order={order}/>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          {usbSupported && !premium && (
            <Button type="button" variant="secondary" onClick={() => printToUsb()} disabled={usbBusy} className="gap-2">
              <Usb className="h-4 w-4" />
              {usbBusy ? "Sending…" : "USB Printer"}
            </Button>
          )}
          <Button onClick={handlePrint} className="gap-2">
            <Printer className="h-4 w-4" />
            Print Receipt
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
