import { orderDue, orderPaid, paymentMethodLabel } from "@/lib/receivables";
import { forwardRef } from "react";
import { Order } from "@/types";
import { settingsStorage } from "@/lib/storage";
import { format } from "date-fns";
import { RECEIPT_LABELS, getProductLanguage, isRtl, localizeSoldAs, localizedName, unitLabel, type ProductLanguage } from "@/lib/productLanguage";
import { formatQuantity } from "@/lib/unitConversions";
import { QRCodeSVG } from "qrcode.react";
import { getStoreBrand } from "@/lib/storeBrand";

interface ReceiptProps {
  order: Order;
  /** Language to print in; defaults to the language selected on this device. */
  language?: ProductLanguage;
}

const money = (amount: number) =>
  new Intl.NumberFormat("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(amount);

/** QR content: the customer's portal (bill + points) when known, else verifiable bill details. */
export function receiptQrValue(order: Order, businessName?: string): string {
  if (order.customerId && typeof window !== "undefined") {
    return `${window.location.origin}/portal/${order.customerId}?order=${encodeURIComponent(order.id)}`;
  }
  return `${businessName || "MJ Traders"} | Bill ${order.orderNumber} | ${order.createdAt.slice(0, 10)} | Total ${order.total.toFixed(2)}`;
}

/** Compact, high-contrast thermal receipt printed entirely in one language. */
export const Receipt = forwardRef<HTMLDivElement, ReceiptProps>(({ order, language }, ref) => {
  const settings = settingsStorage.get();
  const brand = getStoreBrand();
  const lang = language ?? getProductLanguage();
  const t = RECEIPT_LABELS[lang] ?? RECEIPT_LABELS.en;
  const rtl = isRtl(lang);
  const rule = <div className="my-1 border-t border-dashed border-black" />;
  const row = "flex justify-between gap-2";

  return (
    <div
      ref={ref}
      dir={rtl ? "rtl" : "ltr"}
      lang={lang}
      className="receipt-print mx-auto w-full max-w-[80mm] bg-white px-[3mm] py-[2mm] text-[12px] leading-tight text-black"
      style={{
        color: "#000",
        fontFamily: rtl ? "'Noto Naskh Arabic','Noto Sans Arabic',Tahoma,sans-serif" : "'Courier New',ui-monospace,monospace",
      }}
    >
      <div className="text-center">
        <div className="text-[18px] font-extrabold tracking-wide">{settings.businessName || "MJ Traders"}</div>
        {brand.tagline && <div className="text-[11px] italic">{brand.tagline}</div>}
        {settings.businessAddress && <div>{settings.businessAddress}</div>}
        {settings.businessPhone && <div dir="ltr">{settings.businessPhone}</div>}
      </div>
      {rule}
      <div className={row}><span>{t.order}</span><span className="font-bold" dir="ltr">{order.orderNumber}</span></div>
      <div className={row}><span>{t.date}</span><span dir="ltr">{format(new Date(order.createdAt), `${settings.dateFormat} HH:mm`)}</span></div>
      {order.customerName && <div className={row}><span>{t.customer}</span><span>{order.customerName}</span></div>}
      {rule}
      <div className="grid grid-cols-[auto_1fr_auto_auto_auto] gap-x-1.5 border-b border-black font-bold">
        <span>#</span><span>{t.item}</span><span className="text-end">{t.qty}</span><span className="text-end">{t.rate}</span><span className="text-end">{t.amount}</span>
      </div>
      {order.items.map((item, index) => (
        <div key={index} className="grid grid-cols-[auto_1fr_auto_auto_auto] gap-x-1.5">
          <span className="tabular-nums">{index + 1}</span>
          <span className="font-bold break-words">{localizedName(item, lang)}</span>
          <span className="text-end tabular-nums" dir="ltr">{formatQuantity(item.quantity)} {unitLabel(item.unit, lang)}</span>
          <span className="text-end tabular-nums" dir="ltr">{money(item.price)}</span>
          <span className="text-end tabular-nums font-bold" dir="ltr">{money(item.total)}</span>
          {item.soldAs && <span className="col-span-4 col-start-2 text-[10px]">{localizeSoldAs(item.soldAs, lang)}</span>}
        </div>
      ))}
      {rule}
      <div className={row}><span>{t.items}</span><span dir="ltr">{order.items.length}</span></div>
      <div className={row}><span>{t.subtotal}</span><span dir="ltr">{money(order.subtotal)}</span></div>
      {order.discount > 0 && <div className={row}><span>{t.discount}</span><span dir="ltr">-{money(order.discount)}</span></div>}
      {order.tax > 0 && <div className={row}><span>{t.tax}</span><span dir="ltr">{money(order.tax)}</span></div>}
      <div className={`${row} my-1 border-y-2 border-black py-0.5 text-[16px] font-extrabold`}><span>{t.total}</span><span dir="ltr">{settings.currency} {money(order.total)}</span></div>
      <div className={row}><span>{t.payment}</span><span className="uppercase" dir="ltr">{paymentMethodLabel(order.paymentChannel ?? order.paymentMethod)} · {order.paymentStatus}</span></div>
      <div className={row}><span>{t.paid}</span><span dir="ltr">{settings.currency} {money(orderPaid(order))}</span></div>
      <div className={`${row} font-extrabold`}><span>{t.due}</span><span dir="ltr">{settings.currency} {money(orderDue(order))}</span></div>
      {order.paymentReference && <div className={row}><span>Ref</span><span dir="ltr">{order.paymentReference}</span></div>}
      {order.notes && <div className="mt-1">{t.notes}: {order.notes}</div>}
      {brand.invoice_terms && <div className="mt-1 text-[10px] whitespace-pre-line">{brand.invoice_terms}</div>}
      {rule}
      <div className="flex flex-col items-center gap-0.5 py-1">
        <QRCodeSVG value={receiptQrValue(order, settings.businessName)} size={88} level="M" marginSize={2} fgColor="#000000" bgColor="#ffffff" />
        <div className="text-[10px]">{order.customerId ? "Scan to view your bill & points" : "Scan to verify this bill"}</div>
      </div>
      <div className="text-center font-bold">{lang === "en" ? (brand.invoice_footer || "Thank You for Shopping with Us!") : t.thanks}</div>
      <div className="text-center text-[10px]">Powered by Pioneer Digital Solutions</div>
    </div>
  );
});

Receipt.displayName = "Receipt";
