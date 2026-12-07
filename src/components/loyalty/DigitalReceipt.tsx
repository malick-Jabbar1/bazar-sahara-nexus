import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Separator } from "@/components/ui/separator";
import { Badge } from "@/components/ui/badge";
import { Order, AppSettings } from "@/types";
import { format } from "date-fns";
import { Receipt, Store, Calendar, CreditCard, Package } from "lucide-react";

interface DigitalReceiptProps {
  order: Order | null;
  settings: AppSettings;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export function DigitalReceipt({ order, settings, open, onOpenChange }: DigitalReceiptProps) {
  if (!order) return null;

  const formatCurrency = (amount: number) => {
    return new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency: settings.currency || 'PKR',
    }).format(amount);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md bg-slate-800 border-slate-700 max-h-[90vh] overflow-y-auto">
        <DialogHeader className="text-center">
          <div className="flex justify-center mb-2">
            <div className="h-12 w-12 rounded-full bg-gradient-to-br from-purple-500 to-pink-500 flex items-center justify-center">
              <Receipt className="h-6 w-6 text-white" />
            </div>
          </div>
          <DialogTitle className="text-xl text-white">
            {settings.businessName || 'MJ Traders'}
          </DialogTitle>
          <p className="text-xs text-muted-foreground">Powered by Pioneer Digital Solutions</p>
          {settings.businessAddress && (
            <p className="text-xs text-muted-foreground">{settings.businessAddress}</p>
          )}
          {settings.businessPhone && (
            <p className="text-xs text-muted-foreground">{settings.businessPhone}</p>
          )}
        </DialogHeader>

        <Separator className="bg-slate-700" />

        {/* Order Info */}
        <div className="space-y-2 text-sm">
          <div className="flex justify-between items-center">
            <div className="flex items-center gap-2 text-muted-foreground">
              <Store className="h-4 w-4" />
              <span>Order #</span>
            </div>
            <span className="text-white font-medium">{order.orderNumber}</span>
          </div>
          <div className="flex justify-between items-center">
            <div className="flex items-center gap-2 text-muted-foreground">
              <Calendar className="h-4 w-4" />
              <span>Date</span>
            </div>
            <span className="text-white">{format(new Date(order.createdAt), 'MMM dd, yyyy HH:mm')}</span>
          </div>
          <div className="flex justify-between items-center">
            <div className="flex items-center gap-2 text-muted-foreground">
              <CreditCard className="h-4 w-4" />
              <span>Payment</span>
            </div>
            <Badge variant="outline" className="text-xs capitalize">
              {order.paymentMethod}
            </Badge>
          </div>
          <div className="flex justify-between items-center">
            <div className="flex items-center gap-2 text-muted-foreground">
              <Package className="h-4 w-4" />
              <span>Status</span>
            </div>
            <Badge 
              variant={order.paymentStatus === 'paid' ? 'default' : 'secondary'}
              className={order.paymentStatus === 'paid' ? 'bg-green-600' : ''}
            >
              {order.paymentStatus}
            </Badge>
          </div>
        </div>

        <Separator className="bg-slate-700" />

        {/* Items */}
        <div className="space-y-3">
          <h4 className="text-sm font-medium text-muted-foreground">Items Purchased</h4>
          <div className="space-y-2">
            {order.items.map((item, index) => (
              <div key={index} className="flex justify-between items-start py-2 border-b border-slate-700/50 last:border-0">
                <div className="flex-1">
                  <p className="text-white text-sm font-medium">{item.productName}</p>
                  <p className="text-xs text-muted-foreground">
                    {item.quantity} × {formatCurrency(item.price)}
                  </p>
                </div>
                <p className="text-white text-sm font-semibold">
                  {formatCurrency(item.total)}
                </p>
              </div>
            ))}
          </div>
        </div>

        <Separator className="bg-slate-700" />

        {/* Totals */}
        <div className="space-y-2 text-sm">
          <div className="flex justify-between">
            <span className="text-muted-foreground">Subtotal</span>
            <span className="text-white">{formatCurrency(order.subtotal)}</span>
          </div>
          {order.tax > 0 && (
            <div className="flex justify-between">
              <span className="text-muted-foreground">Tax ({settings.taxRate || 0}%)</span>
              <span className="text-white">{formatCurrency(order.tax)}</span>
            </div>
          )}
          {order.discount > 0 && (
            <div className="flex justify-between text-green-500">
              <span>Discount {order.couponCode && `(${order.couponCode})`}</span>
              <span>-{formatCurrency(order.discount)}</span>
            </div>
          )}
          <Separator className="bg-slate-700" />
          <div className="flex justify-between text-lg font-bold">
            <span className="text-white">Total</span>
            <span className="text-white">{formatCurrency(order.total)}</span>
          </div>
        </div>

        {/* Footer */}
        {settings.receiptFooter && (
          <>
            <Separator className="bg-slate-700" />
            <p className="text-center text-xs text-muted-foreground">
              {settings.receiptFooter}
            </p>
          </>
        )}

        <p className="text-center text-xs text-muted-foreground mt-2">
          Thank you for your purchase!
        </p>
      </DialogContent>
    </Dialog>
  );
}
