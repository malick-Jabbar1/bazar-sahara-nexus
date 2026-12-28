import { SaleShareActions } from "./SaleShareActions";
import { storeDeviceStorage } from "@/lib/storeDeviceStorage";
import { useRef, useState } from "react";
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
import { Printer } from "lucide-react";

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
        <p className="text-xs text-muted-foreground">Prints through your device’s print dialog, so USB (including OTG on Android), Bluetooth and Wi‑Fi printers all work.</p>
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
          <Button onClick={handlePrint} className="gap-2">
            <Printer className="h-4 w-4" />
            Print Receipt
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
