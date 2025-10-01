import { useRef } from "react";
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
import { Order } from "@/types";
import { Printer } from "lucide-react";

interface PrintReceiptProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  order: Order;
}

export function PrintReceipt({ open, onOpenChange, order }: PrintReceiptProps) {
  const receiptRef = useRef<HTMLDivElement>(null);

  const handlePrint = useReactToPrint({
    contentRef: receiptRef,
    documentTitle: `Receipt-${order.orderNumber}`,
    pageStyle: `
      @page {
        size: 80mm auto;
        margin: 0;
      }
      @media print {
        body {
          margin: 0;
          padding: 0;
        }
        .receipt-print {
          max-width: 80mm;
          margin: 0 auto;
        }
      }
    `,
  });

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md max-h-[80vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Printer className="h-5 w-5" />
            Print Receipt
          </DialogTitle>
          <DialogDescription>
            Preview and print receipt for order {order.orderNumber}
          </DialogDescription>
        </DialogHeader>

        <div className="border rounded-lg p-4 bg-muted/20 overflow-auto max-h-[50vh]">
          <Receipt ref={receiptRef} order={order} />
        </div>

        <DialogFooter>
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
