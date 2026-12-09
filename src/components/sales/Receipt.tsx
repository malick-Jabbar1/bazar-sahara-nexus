import { forwardRef } from "react";
import { Order } from "@/types";
import { settingsStorage } from "@/lib/storage";
import { format } from "date-fns";
import { RECEIPT_LABELS, getProductLanguage, isRtl, localizeSoldAs, localizedName, unitLabel, type ProductLanguage } from "@/lib/productLanguage";
import { formatQuantity } from "@/lib/unitConversions";

interface ReceiptProps {
  order: Order;
  /** Language to print in; defaults to the language selected on this device. */
  language?: ProductLanguage;
}

const money = (amount: number) =>
  new Intl.NumberFormat("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(amount);

/** Compact, high-contrast thermal receipt printed entirely in one language. */
export const Receipt = forwardRef<HTMLDivElement, ReceiptProps>(({ order, language }, ref) => {
  const settings = settingsStorage.get();
  const lang = language ?? getProductLanguage();
  const t = RECEIPT_LABELS[lang];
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
        <div className="text-[15px] font-bold">{settings.businessName || "MJ Traders"}</div>
        {settings.businessAddress && <div>{settings.businessAddress}</div>}
        {settings.businessPhone && <div dir="ltr">{settings.businessPhone}</div>}
      </div>
      {rule}
      <div className={row}><span>{t.order}</span><span className="font-bold" dir="ltr">{order.orderNumber}</span></div>
      <div className={row}><span>{t.date}</span><span dir="ltr">{format(new Date(order.createdAt), `${settings.dateFormat} HH:mm`)}</span></div>
      {order.customerName && <div className={row}><span>{t.customer}</span><span>{order.customerName}</span></div>}
      {rule}
      <div className="grid grid-cols-[1fr_auto_auto] gap-x-2 font-bold">
        <span>{t.item}</span><span className="text-end">{t.qty}</span><span className="text-end">{t.amount}</span>
      </div>
      {order.items.map((item, index) => (
        <div key={index} className="grid grid-cols-[1fr_auto_auto] gap-x-2">
          <span className="font-bold break-words">{localizedName(item, lang)}</span>
          <span className="text-end tabular-nums" dir="ltr">{formatQuantity(item.quantity)} {unitLabel(item.unit, lang)}</span>
          <span className="text-end tabular-nums" dir="ltr">{money(item.total)}</span>
          <span className="col-span-3 text-[11px]">
            <span dir="ltr">@ {money(item.price)}/{unitLabel(item.unit, lang) || "-"}</span>
            {item.soldAs && <span> · {localizeSoldAs(item.soldAs, lang)}</span>}
          </span>
        </div>
      ))}
      {rule}
      <div className={row}><span>{t.items}</span><span dir="ltr">{order.items.length}</span></div>
      <div className={row}><span>{t.subtotal}</span><span dir="ltr">{money(order.subtotal)}</span></div>
      {order.discount > 0 && <div className={row}><span>{t.discount}</span><span dir="ltr">-{money(order.discount)}</span></div>}
      {order.tax > 0 && <div className={row}><span>{t.tax}</span><span dir="ltr">{money(order.tax)}</span></div>}
      <div className={`${row} text-[15px] font-bold`}><span>{t.total}</span><span dir="ltr">{settings.currency} {money(order.total)}</span></div>
      <div className={row}><span>{t.payment}</span><span className="uppercase" dir="ltr">{order.paymentMethod} · {order.paymentStatus}</span></div>
      {order.notes && <div className="mt-1">{t.notes}: {order.notes}</div>}
      {rule}
      <div className="text-center">{lang === "en" ? (settings.receiptFooter || t.thanks) : t.thanks}</div>
      <div className="text-center text-[10px]">Powered by Pioneer Digital Solutions</div>
    </div>
  );
});

Receipt.displayName = "Receipt";
