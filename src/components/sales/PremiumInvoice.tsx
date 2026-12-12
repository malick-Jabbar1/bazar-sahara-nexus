import { forwardRef } from "react";
import { format } from "date-fns";
import { QRCodeSVG } from "qrcode.react";
import type { Order } from "@/types";
import { settingsStorage } from "@/lib/storage";
import { getStoreBrand } from "@/lib/storeBrand";
import { orderDue, orderPaid, paymentMethodLabel } from "@/lib/receivables";
import { RECEIPT_LABELS, getProductLanguage, isRtl, localizedName, unitLabel, type ProductLanguage } from "@/lib/productLanguage";
import { formatQuantity } from "@/lib/unitConversions";
import { receiptQrValue } from "./Receipt";

const money = (n: number) => new Intl.NumberFormat("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(n);

/** Full-page branded invoice for A4/Letter printers, coloured with the store's allotted brand. */
export const PremiumInvoice = forwardRef<HTMLDivElement, { order: Order; language?: ProductLanguage }>(({ order, language }, ref) => {
  const settings = settingsStorage.get();
  const brand = getStoreBrand();
  const lang = language ?? getProductLanguage();
  const t = RECEIPT_LABELS[lang] ?? RECEIPT_LABELS.en;
  const rtl = isRtl(lang);
  const primary = brand.primary_color || "#1e3a8a";
  const accent = brand.accent_color || "#d4a017";
  const cur = settings.currency;

  return (
    <div ref={ref} dir={rtl ? "rtl" : "ltr"} lang={lang} className="premium-invoice bg-white text-[13px] text-slate-900"
      style={{ width: "100%", maxWidth: "210mm", minHeight: "270mm", fontFamily: rtl ? "'Noto Naskh Arabic',Tahoma,sans-serif" : "Georgia,'Times New Roman',serif", WebkitPrintColorAdjust: "exact", printColorAdjust: "exact" }}>
      <div className="relative overflow-hidden px-8 pb-10 pt-6 text-white" style={{ background: `linear-gradient(135deg, ${primary}, ${primary}cc)`, borderBottomLeftRadius: "50% 18%", borderBottomRightRadius: "50% 18%" }}>
        <div className="flex items-center gap-5">
          {brand.logo_url && <img src={brand.logo_url} alt="" className="h-20 w-20 rounded-xl bg-white object-contain p-1" />}
          <div className="flex-1">
            <div className="text-4xl font-bold tracking-wide" style={{ color: accent }}>{brand.name}</div>
            {brand.tagline && <div className="mt-1 italic opacity-90">{brand.tagline}</div>}
            <div className="mt-2 text-xs opacity-90" dir="ltr">{[brand.address || settings.businessAddress, brand.phone || settings.businessPhone, brand.email].filter(Boolean).join("  •  ")}</div>
            {brand.tax_number && <div className="text-xs opacity-90">NTN: {brand.tax_number}</div>}
          </div>
          <div className="text-end">
            <div className="text-2xl font-bold uppercase tracking-widest">Invoice</div>
            <div className="text-xs" dir="ltr">#{order.orderNumber}</div>
            <div className="text-xs" dir="ltr">{format(new Date(order.createdAt), `${settings.dateFormat} HH:mm`)}</div>
          </div>
        </div>
      </div>

      <div className="px-8 py-5">
        {order.customerName && (
          <div className="mb-4 rounded-lg border-s-4 bg-slate-50 px-4 py-2" style={{ borderColor: accent }}>
            <div className="text-xs uppercase text-slate-500">{t.customer}</div>
            <div className="font-semibold">{order.customerName}{order.customerPhone ? ` · ${order.customerPhone}` : ""}</div>
          </div>
        )}
        <table className="w-full border-collapse">
          <thead>
            <tr className="text-white" style={{ background: primary }}>
              <th className="px-3 py-2 text-start">#</th><th className="px-3 py-2 text-start">{t.item}</th>
              <th className="px-3 py-2 text-end">{t.qty}</th><th className="px-3 py-2 text-end">{t.rate}</th><th className="px-3 py-2 text-end">{t.amount}</th>
            </tr>
          </thead>
          <tbody>
            {order.items.map((it, i) => (
              <tr key={i} className={i % 2 ? "bg-slate-50" : ""} style={{ borderBottom: "1px solid #e2e8f0" }}>
                <td className="px-3 py-2">{i + 1}</td>
                <td className="px-3 py-2 font-semibold">{localizedName(it, lang)}</td>
                <td className="px-3 py-2 text-end" dir="ltr">{formatQuantity(it.quantity)} {unitLabel(it.unit, lang)}</td>
                <td className="px-3 py-2 text-end" dir="ltr">{money(it.price)}</td>
                <td className="px-3 py-2 text-end font-semibold" dir="ltr">{money(it.total)}</td>
              </tr>
            ))}
          </tbody>
        </table>

        <div className="mt-5 flex items-start justify-between gap-6">
          <div className="flex items-center gap-3">
            <QRCodeSVG value={receiptQrValue(order, brand.name)} size={96} level="M" marginSize={1} />
            <div className="max-w-[60mm] text-xs text-slate-600">
              <div>{t.payment}: {paymentMethodLabel(order.paymentChannel ?? order.paymentMethod)} · {order.paymentStatus}</div>
              {order.paymentReference && <div>Ref: {order.paymentReference}</div>}
              <div className="mt-1">{order.customerId ? "Scan to view your bill & points" : "Scan to verify this bill"}</div>
            </div>
          </div>
          <div className="w-[75mm] space-y-1" dir="ltr">
            <div className="flex justify-between"><span>{t.subtotal}</span><span>{money(order.subtotal)}</span></div>
            {order.discount > 0 && <div className="flex justify-between"><span>{t.discount}</span><span>-{money(order.discount)}</span></div>}
            {order.tax > 0 && <div className="flex justify-between"><span>{t.tax}</span><span>{money(order.tax)}</span></div>}
            <div className="flex justify-between rounded-lg px-3 py-2 text-lg font-bold text-white" style={{ background: accent }}><span>Grand Total</span><span>{cur} {money(order.total)}</span></div>
            <div className="flex justify-between"><span>{t.paid}</span><span>{money(orderPaid(order))}</span></div>
            {orderDue(order) > 0 && <div className="flex justify-between font-bold"><span>{t.due}</span><span>{money(orderDue(order))}</span></div>}
          </div>
        </div>

        {brand.invoice_terms && <div className="mt-6 whitespace-pre-line rounded-lg bg-slate-50 p-3 text-xs text-slate-600"><b>Terms:</b> {brand.invoice_terms}</div>}
      </div>

      <div className="mx-8 mt-4 flex items-center justify-between rounded-xl px-6 py-3 text-white" style={{ background: primary }}>
        <span className="text-lg italic" style={{ fontFamily: "'Brush Script MT',cursive" }}>{brand.invoice_footer || "Thank You for Shopping with Us!"}</span>
        <span className="text-[10px] opacity-80">Powered by Pioneer Digital Solutions</span>
      </div>
    </div>
  );
});
PremiumInvoice.displayName = "PremiumInvoice";
