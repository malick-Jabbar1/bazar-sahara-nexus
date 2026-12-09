import { useRef } from "react";
import { useReactToPrint } from "react-to-print";
import { Button } from "@/components/ui/button";
import { Printer } from "lucide-react";
import { Return } from "@/types";
import { settingsStorage } from "@/lib/storage";
import { format } from "date-fns";

interface PrintReturnProps {
  returnItem: Return;
}

function ReturnPrintView({ returnItem }: { returnItem: Return }) {
  const settings = settingsStorage.get();
  const currency = settings.currency || "PKR";

  const refundMethodLabel = (m: string) => {
    const map: Record<string, string> = { cash: "Cash", card: "Card Refund", bank: "Bank Transfer", store_credit: "Store Credit" };
    return map[m] || m;
  };

  const statusColor = returnItem.status === "approved" ? "#16a34a" : returnItem.status === "rejected" ? "#dc2626" : "#f59e0b";

  return (
    <div style={{ fontFamily: "Arial, sans-serif", padding: "32px", maxWidth: "700px", margin: "0 auto", color: "#1a1a1a" }}>
      {/* Header */}
      <div style={{ display: "flex", justifyContent: "space-between", marginBottom: "32px", borderBottom: "2px solid #e5e7eb", paddingBottom: "20px" }}>
        <div>
          <h1 style={{ fontSize: "28px", fontWeight: "bold", margin: 0 }}>{settings.businessName || "MJ Traders"}</h1>
          <p style={{ fontStyle: "italic", fontSize: "13px", margin: "2px 0 0" }}>Quality Products, Better Life</p>
          <p>Powered by Pioneer Digital Solutions</p>
          {settings.businessAddress && <p style={{ margin: "4px 0", color: "#6b7280", fontSize: "13px" }}>{settings.businessAddress}</p>}
          {settings.businessPhone && <p style={{ margin: "4px 0", color: "#6b7280", fontSize: "13px" }}>{settings.businessPhone}</p>}
        </div>
        <div style={{ textAlign: "right" }}>
          <p style={{ fontSize: "20px", fontWeight: "bold", color: "#4f46e5", margin: 0 }}>RETURN / REFUND</p>
          <p style={{ fontSize: "18px", fontWeight: "600", margin: "4px 0" }}>{returnItem.returnNumber}</p>
          <p style={{ color: "#6b7280", fontSize: "13px" }}>Date: {format(new Date(returnItem.createdAt), "dd/MM/yyyy")}</p>
          <span style={{ background: statusColor, color: "white", padding: "2px 10px", borderRadius: "4px", fontSize: "12px", textTransform: "capitalize" }}>
            {returnItem.status}
          </span>
        </div>
      </div>

      {/* Info Grid */}
      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "16px", marginBottom: "24px" }}>
        <div style={{ padding: "12px", background: "#f9fafb", borderRadius: "6px" }}>
          <p style={{ fontSize: "11px", color: "#6b7280", marginBottom: "4px", textTransform: "uppercase", fontWeight: "600" }}>Customer</p>
          <p style={{ fontWeight: "600", margin: 0 }}>{returnItem.customerName}</p>
        </div>
        <div style={{ padding: "12px", background: "#f9fafb", borderRadius: "6px" }}>
          <p style={{ fontSize: "11px", color: "#6b7280", marginBottom: "4px", textTransform: "uppercase", fontWeight: "600" }}>Original Order</p>
          <p style={{ fontWeight: "600", margin: 0 }}>{returnItem.orderNumber}</p>
        </div>
        <div style={{ padding: "12px", background: "#f9fafb", borderRadius: "6px" }}>
          <p style={{ fontSize: "11px", color: "#6b7280", marginBottom: "4px", textTransform: "uppercase", fontWeight: "600" }}>Refund Method</p>
          <p style={{ fontWeight: "600", margin: 0 }}>{refundMethodLabel(returnItem.refundMethod)}</p>
        </div>
        <div style={{ padding: "12px", background: "#f9fafb", borderRadius: "6px" }}>
          <p style={{ fontSize: "11px", color: "#6b7280", marginBottom: "4px", textTransform: "uppercase", fontWeight: "600" }}>Reason</p>
          <p style={{ fontWeight: "600", margin: 0 }}>{returnItem.reason}</p>
        </div>
      </div>

      {/* Items */}
      <table style={{ width: "100%", borderCollapse: "collapse", marginBottom: "24px" }}>
        <thead>
          <tr style={{ background: "#f3f4f6" }}>
            <th style={{ padding: "10px 12px", textAlign: "left", fontSize: "12px", fontWeight: "600", textTransform: "uppercase", color: "#6b7280" }}>Product</th>
            <th style={{ padding: "10px 12px", textAlign: "right", fontSize: "12px", fontWeight: "600", textTransform: "uppercase", color: "#6b7280" }}>Qty</th>
            <th style={{ padding: "10px 12px", textAlign: "right", fontSize: "12px", fontWeight: "600", textTransform: "uppercase", color: "#6b7280" }}>Price</th>
            <th style={{ padding: "10px 12px", textAlign: "right", fontSize: "12px", fontWeight: "600", textTransform: "uppercase", color: "#6b7280" }}>Total</th>
          </tr>
        </thead>
        <tbody>
          {returnItem.items.map((item, i) => (
            <tr key={i} style={{ borderBottom: "1px solid #e5e7eb" }}>
              <td style={{ padding: "10px 12px", fontSize: "14px", fontWeight: "500" }}>{item.productName}</td>
              <td style={{ padding: "10px 12px", textAlign: "right", fontSize: "14px" }}>{item.quantity}</td>
              <td style={{ padding: "10px 12px", textAlign: "right", fontSize: "14px" }}>{currency} {item.price.toFixed(2)}</td>
              <td style={{ padding: "10px 12px", textAlign: "right", fontSize: "14px", fontWeight: "600" }}>{currency} {item.total.toFixed(2)}</td>
            </tr>
          ))}
        </tbody>
      </table>

      {/* Refund Total */}
      <div style={{ display: "flex", justifyContent: "flex-end" }}>
        <div style={{ width: "220px", background: "#fef3c7", borderRadius: "8px", padding: "16px" }}>
          <div style={{ display: "flex", justifyContent: "space-between", fontSize: "18px", fontWeight: "bold" }}>
            <span>Refund Amount:</span>
            <span style={{ color: "#b45309" }}>{currency} {returnItem.refundAmount.toFixed(2)}</span>
          </div>
        </div>
      </div>

      {returnItem.notes && (
        <div style={{ marginTop: "16px", padding: "12px", background: "#f9fafb", borderRadius: "6px" }}>
          <p style={{ fontSize: "12px", fontWeight: "600", color: "#6b7280", marginBottom: "4px" }}>Notes</p>
          <p style={{ fontSize: "13px", margin: 0 }}>{returnItem.notes}</p>
        </div>
      )}

      <div style={{ marginTop: "40px", borderTop: "1px solid #e5e7eb", paddingTop: "12px", textAlign: "center", color: "#9ca3af", fontSize: "12px" }}>
        <p>Powered by Pioneer Digital Solutions</p>
      </div>
    </div>
  );
}

export function PrintReturnButton({ returnItem }: PrintReturnProps) {
  const printRef = useRef<HTMLDivElement>(null);

  const handlePrint = useReactToPrint({
    contentRef: printRef,
    documentTitle: `Return-${returnItem.returnNumber}`,
  });

  return (
    <>
      <Button variant="outline" size="sm" onClick={() => handlePrint()} className="gap-1">
        <Printer className="h-3.5 w-3.5" />
        Print
      </Button>
      <div style={{ display: "none" }}>
        <div ref={printRef}>
          <ReturnPrintView returnItem={returnItem} />
        </div>
      </div>
    </>
  );
}
