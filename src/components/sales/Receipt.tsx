import { forwardRef } from "react";
import { Order } from "@/types";
import { settingsStorage } from "@/lib/storage";
import { format } from "date-fns";
import { Separator } from "@/components/ui/separator";

interface ReceiptProps {
  order: Order;
}

export const Receipt = forwardRef<HTMLDivElement, ReceiptProps>(({ order }, ref) => {
  const settings = settingsStorage.get();

  const formatCurrency = (amount: number) => {
    return new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency: settings.currency,
    }).format(amount);
  };

  return (
    <div ref={ref} className="receipt-print bg-white text-foreground p-8 max-w-[80mm] mx-auto font-mono text-sm">
      {/* Header */}
      <div className="text-center mb-6">
        <h1 className="text-xl font-bold mb-1">{settings.businessName || "MJ Traders"}</h1>
        <p className="text-xs text-muted-foreground">Powered by Pioneer Digital Solutions</p>
        {settings.businessAddress && (
          <p className="text-xs text-muted-foreground">{settings.businessAddress}</p>
        )}
        {settings.businessPhone && (
          <p className="text-xs text-muted-foreground">{settings.businessPhone}</p>
        )}
        {settings.businessEmail && (
          <p className="text-xs text-muted-foreground">{settings.businessEmail}</p>
        )}
      </div>

      <Separator className="my-4" />

      {/* Order Info */}
      <div className="mb-4 space-y-1">
        <div className="flex justify-between">
          <span className="font-semibold">Order #:</span>
          <span>{order.orderNumber}</span>
        </div>
        <div className="flex justify-between">
          <span className="font-semibold">Date:</span>
          <span>{format(new Date(order.createdAt), settings.dateFormat)}</span>
        </div>
        <div className="flex justify-between">
          <span className="font-semibold">Time:</span>
          <span>{format(new Date(order.createdAt), 'HH:mm:ss')}</span>
        </div>
        {order.customerName && (
          <div className="flex justify-between">
            <span className="font-semibold">Customer:</span>
            <span>{order.customerName}</span>
          </div>
        )}
      </div>

      <Separator className="my-4" />

      {/* Items */}
      <div className="mb-4">
        <div className="mb-2">
          <div className="flex justify-between font-semibold">
            <span>Item</span>
            <span>Amount</span>
          </div>
        </div>
        {order.items.map((item, index) => (
          <div key={index} className="mb-2">
            <div className="flex justify-between">
              <span className="flex-1">{item.productName}</span>
            </div>
            <div className="flex justify-between text-muted-foreground text-xs">
              <span>
                {item.quantity} x {formatCurrency(item.price)}
              </span>
              <span>{formatCurrency(item.total)}</span>
            </div>
          </div>
        ))}
      </div>

      <Separator className="my-4" />

      {/* Totals */}
      <div className="space-y-2 mb-4">
        <div className="flex justify-between">
          <span>Subtotal:</span>
          <span>{formatCurrency(order.subtotal)}</span>
        </div>
        {order.discount > 0 && (
          <div className="flex justify-between">
            <span>Discount:</span>
            <span>-{formatCurrency(order.discount)}</span>
          </div>
        )}
        <div className="flex justify-between">
          <span>Tax ({settings.taxRate}%):</span>
          <span>{formatCurrency(order.tax)}</span>
        </div>
        <Separator className="my-2" />
        <div className="flex justify-between text-lg font-bold">
          <span>TOTAL:</span>
          <span>{formatCurrency(order.total)}</span>
        </div>
      </div>

      <Separator className="my-4" />

      {/* Payment Info */}
      <div className="mb-4">
        <div className="flex justify-between">
          <span className="font-semibold">Payment Method:</span>
          <span className="uppercase">{order.paymentMethod}</span>
        </div>
        <div className="flex justify-between">
          <span className="font-semibold">Status:</span>
          <span className="uppercase">{order.paymentStatus}</span>
        </div>
      </div>

      {/* Notes */}
      {order.notes && (
        <>
          <Separator className="my-4" />
          <div className="mb-4">
            <p className="font-semibold mb-1">Notes:</p>
            <p className="text-xs text-muted-foreground">{order.notes}</p>
          </div>
        </>
      )}

      <Separator className="my-4" />

      {/* Footer */}
      <div className="text-center text-xs text-muted-foreground">
        {settings.receiptFooter || 'Thank you for shopping at MJ Traders!'}
      </div>
    </div>
  );
});

Receipt.displayName = "Receipt";
