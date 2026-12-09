import { useRef } from "react";
import { useReactToPrint } from "react-to-print";
import { Button } from "@/components/ui/button";
import { Printer } from "lucide-react";
import { PurchaseOrder } from "@/types";
import { settingsStorage } from "@/lib/storage";
import { format } from "date-fns";

interface PrintPurchaseOrderProps {
  po: PurchaseOrder;
}

function POPrintView({ po }: { po: PurchaseOrder }) {
  const settings = settingsStorage.get();
  const currency = settings.currency || "PKR";

  return (
    <div style={{ fontFamily: "Arial, sans-serif", padding: "32px", maxWidth: "800px", margin: "0 auto", color: "#1a1a1a" }}>
      {/* Header */}
      <div style={{ display: "flex", justifyContent: "space-between", marginBottom: "32px", borderBottom: "2px solid #e5e7eb", paddingBottom: "20px" }}>
        <div>
          <h1 style={{ fontSize: "28px", fontWeight: "bold", margin: 0 }}>{settings.businessName || "MJ Traders"}</h1>
          <p style={{ fontStyle: "italic", fontSize: "13px", margin: "2px 0 0" }}>Quality Products, Better Life</p>
          <p>Powered by Pioneer Digital Solutions</p>
          {settings.businessAddress && <p style={{ margin: "4px 0", color: "#6b7280", fontSize: "13px" }}>{settings.businessAddress}</p>}
          {settings.businessPhone && <p style={{ margin: "4px 0", color: "#6b7280", fontSize: "13px" }}>{settings.businessPhone}</p>}
          {settings.businessEmail && <p style={{ margin: "4px 0", color: "#6b7280", fontSize: "13px" }}>{settings.businessEmail}</p>}
        </div>
        <div style={{ textAlign: "right" }}>
          <p style={{ fontSize: "20px", fontWeight: "bold", color: "#4f46e5", margin: 0 }}>PURCHASE ORDER</p>
          <p style={{ fontSize: "18px", fontWeight: "600", margin: "4px 0" }}>{po.poNumber}</p>
          <p style={{ color: "#6b7280", fontSize: "13px" }}>Date: {format(new Date(po.createdAt), "dd/MM/yyyy")}</p>
          {po.expectedDate && <p style={{ color: "#6b7280", fontSize: "13px" }}>Expected: {format(new Date(po.expectedDate), "dd/MM/yyyy")}</p>}
          <span style={{ background: po.status === "received" ? "#16a34a" : "#4f46e5", color: "white", padding: "2px 10px", borderRadius: "4px", fontSize: "12px", textTransform: "capitalize" }}>
            {po.status}
          </span>
        </div>
      </div>

      {/* Supplier */}
      <div style={{ marginBottom: "24px" }}>
        <h3 style={{ fontSize: "13px", color: "#6b7280", marginBottom: "6px", fontWeight: "600", textTransform: "uppercase", letterSpacing: "0.05em" }}>SUPPLIER</h3>
        <p style={{ fontWeight: "600", fontSize: "16px", margin: 0 }}>{po.supplierName}</p>
      </div>

      {/* Items Table */}
      <table style={{ width: "100%", borderCollapse: "collapse", marginBottom: "24px" }}>
        <thead>
          <tr style={{ background: "#f3f4f6" }}>
            <th style={{ padding: "10px 12px", textAlign: "left", fontSize: "12px", fontWeight: "600", textTransform: "uppercase", color: "#6b7280" }}>#</th>
            <th style={{ padding: "10px 12px", textAlign: "left", fontSize: "12px", fontWeight: "600", textTransform: "uppercase", color: "#6b7280" }}>Product</th>
            <th style={{ padding: "10px 12px", textAlign: "right", fontSize: "12px", fontWeight: "600", textTransform: "uppercase", color: "#6b7280" }}>Qty</th>
            <th style={{ padding: "10px 12px", textAlign: "right", fontSize: "12px", fontWeight: "600", textTransform: "uppercase", color: "#6b7280" }}>Unit Cost</th>
            <th style={{ padding: "10px 12px", textAlign: "right", fontSize: "12px", fontWeight: "600", textTransform: "uppercase", color: "#6b7280" }}>Total</th>
          </tr>
        </thead>
        <tbody>
          {po.items.map((item, i) => (
            <tr key={i} style={{ borderBottom: "1px solid #e5e7eb" }}>
              <td style={{ padding: "10px 12px", fontSize: "14px", color: "#6b7280" }}>{i + 1}</td>
              <td style={{ padding: "10px 12px", fontSize: "14px", fontWeight: "500" }}>{item.productName}</td>
              <td style={{ padding: "10px 12px", textAlign: "right", fontSize: "14px" }}>{item.quantity}</td>
              <td style={{ padding: "10px 12px", textAlign: "right", fontSize: "14px" }}>{currency} {item.cost.toFixed(2)}</td>
              <td style={{ padding: "10px 12px", textAlign: "right", fontSize: "14px", fontWeight: "600" }}>{currency} {item.total.toFixed(2)}</td>
            </tr>
          ))}
        </tbody>
      </table>

      {/* Totals */}
      <div style={{ display: "flex", justifyContent: "flex-end" }}>
        <div style={{ width: "260px" }}>
          <div style={{ display: "flex", justifyContent: "space-between", padding: "6px 0", fontSize: "14px" }}>
            <span style={{ color: "#6b7280" }}>Subtotal:</span>
            <span>{currency} {po.subtotal.toFixed(2)}</span>
          </div>
          <div style={{ display: "flex", justifyContent: "space-between", padding: "6px 0", fontSize: "14px" }}>
            <span style={{ color: "#6b7280" }}>Tax:</span>
            <span>{currency} {po.tax.toFixed(2)}</span>
          </div>
          <div style={{ display: "flex", justifyContent: "space-between", padding: "10px 0", fontSize: "18px", fontWeight: "bold", borderTop: "2px solid #1a1a1a", marginTop: "4px" }}>
            <span>Total:</span>
            <span style={{ color: "#4f46e5" }}>{currency} {po.total.toFixed(2)}</span>
          </div>
        </div>
      </div>

      {/* Notes */}
      {po.notes && (
        <div style={{ marginTop: "24px", padding: "12px", background: "#f9fafb", borderRadius: "6px", border: "1px solid #e5e7eb" }}>
          <p style={{ fontSize: "12px", fontWeight: "600", color: "#6b7280", marginBottom: "4px", textTransform: "uppercase" }}>Notes</p>
          <p style={{ fontSize: "13px", margin: 0 }}>{po.notes}</p>
        </div>
      )}

      {/* Footer */}
      <div style={{ marginTop: "48px", borderTop: "1px solid #e5e7eb", paddingTop: "16px", textAlign: "center", color: "#9ca3af", fontSize: "12px" }}>
        <p>Powered by Pioneer Digital Solutions</p>
      </div>
    </div>
  );
}

export function PrintPurchaseOrderButton({ po }: PrintPurchaseOrderProps) {
  const printRef = useRef<HTMLDivElement>(null);

  const handlePrint = useReactToPrint({
    contentRef: printRef,
    documentTitle: `PO-${po.poNumber}`,
  });

  return (
    <>
      <Button variant="outline" size="sm" onClick={() => handlePrint()} className="gap-1">
        <Printer className="h-3.5 w-3.5" />
        Print
      </Button>
      <div style={{ display: "none" }}>
        <div ref={printRef}>
          <POPrintView po={po} />
        </div>
      </div>
    </>
  );
}
