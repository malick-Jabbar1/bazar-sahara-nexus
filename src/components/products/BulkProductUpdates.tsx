import { useMemo, useRef, useState } from "react";
import Papa from "papaparse";
import { AlertCircle, CheckCircle2, Download, FileSpreadsheet, Upload } from "lucide-react";
import {
  Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle,
} from "@/components/ui/dialog";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import type { Product } from "@/types";
import { productStorage } from "@/lib/storage";
import { planProductCsvUpdates, parseProductCsvUpdateRows } from "@/lib/productCsvUpdates";
import { useBusinessType } from "@/hooks/useStore";
import type { ProductCsvUpdateRow } from "@/lib/productCsvUpdates";
import { syncManager } from "@/lib/syncManager";
import { logAuditEvent } from "@/lib/auditLog";
import { useToast } from "@/hooks/use-toast";

interface BulkProductUpdatesProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  products: Product[];
  onUpdated: () => void;
}

export function BulkProductUpdates({ open, onOpenChange, products, onUpdated }: BulkProductUpdatesProps) {
  const [rows, setRows] = useState<ProductCsvUpdateRow[]>([]);
  const [fileName, setFileName] = useState("");
  const [isSaving, setIsSaving] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);
  const { toast } = useToast();
  const business = useBusinessType();
  const plannedRows = useMemo(() => planProductCsvUpdates(rows, products, business), [rows, products, business]);
  const matchingRows = plannedRows.filter((row) => row.status === "update");
  const missingRows = plannedRows.filter((row) => row.status === "not-found");
  const invalidRows = plannedRows.filter((row) => row.status === "invalid");

  const reset = () => {
    setRows([]);
    setFileName("");
    if (inputRef.current) inputRef.current.value = "";
  };

  const handleOpenChange = (nextOpen: boolean) => {
    if (!nextOpen) reset();
    onOpenChange(nextOpen);
  };

  const downloadTemplate = () => {
    const csv = "sku,name,category,price,cost,stock,minStock,unit,description,barcode,isActive,name_ur,name_ar,name_fa,pack_size\n";
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = "karyana_price_quantity_update_template.csv";
    link.click();
    URL.revokeObjectURL(url);
  };

  const handleFile = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;
    setFileName(file.name);
    Papa.parse(file, {
      header: true,
      skipEmptyLines: true,
      complete: (result) => {
        setRows(parseProductCsvUpdateRows(result.data as Record<string, unknown>[]));
        if (result.errors.length > 0) {
          toast({
            title: "Some rows need review",
            description: result.errors[0]?.message ?? "The CSV could not be fully read.",
            variant: "destructive",
          });
        }
      },
      error: (error) => toast({ title: "CSV could not be read", description: error.message, variant: "destructive" }),
    });
  };

  const applyUpdates = async () => {
    const latestPlan = planProductCsvUpdates(rows, productStorage.getAll(), business);
    const updates = latestPlan.filter((row) => row.status === "update" && row.product);
    if (updates.length === 0) return;

    setIsSaving(true);
    let updatedCount = 0;
    const auditEvents: Promise<void>[] = [];
    for (const row of updates) {
      if (!row.product) continue;
      const updated = productStorage.update(row.product.id, row.updates);
      if (!updated) continue;
      updatedCount++;
      const before = Object.fromEntries(Object.keys(row.updates).map((field) => [field, row.product?.[field as keyof Product]]));
      auditEvents.push(logAuditEvent("product_updated", {
        product_name: updated.name,
        sku: updated.sku,
        source: "csv_partial_update",
        before,
        after: row.updates,
      }));
    }

    syncManager.syncProducts();
    await Promise.all(auditEvents);
    onUpdated();
    setIsSaving(false);
    toast({ title: "Inventory updated", description: `Updated ${updatedCount} matching product${updatedCount === 1 ? "" : "s"}.` });
    handleOpenChange(false);
  };

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent className="max-w-3xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2"><FileSpreadsheet className="h-5 w-5" />Update prices and quantities</DialogTitle>
          <DialogDescription>
            Match rows by SKU. Only filled fields change; blank cells keep their current values. New SKUs are skipped—use Import CSV to add new products.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4">
          <Alert>
            <AlertDescription className="text-sm">
              Add any combination of name, category, price, cost, stock, minStock, unit, description, barcode, and isActive. Use <strong>stock</strong> or <strong>qty</strong> for on-hand quantity.
            </AlertDescription>
          </Alert>

          <div className="flex flex-wrap items-center gap-2">
            <Button variant="outline" onClick={downloadTemplate} className="gap-2">
              <Download className="h-4 w-4" />Download update template
            </Button>
            <input ref={inputRef} type="file" accept=".csv,text/csv" onChange={handleFile} className="hidden" aria-label="Choose product update CSV" />
            <Button onClick={() => inputRef.current?.click()} className="gap-2">
              <Upload className="h-4 w-4" />Choose CSV file
            </Button>
            {fileName && <span className="text-sm text-muted-foreground">{fileName}</span>}
          </div>

          {rows.length > 0 && (
            <>
              <div className="grid grid-cols-3 gap-3 text-sm">
                <div className="border p-3"><p className="text-muted-foreground">Will update</p><p className="text-xl font-semibold">{matchingRows.length}</p></div>
                <div className="border p-3"><p className="text-muted-foreground">SKU not found</p><p className="text-xl font-semibold">{missingRows.length}</p></div>
                <div className="border p-3"><p className="text-muted-foreground">Needs review</p><p className="text-xl font-semibold">{invalidRows.length}</p></div>
              </div>

              <div className="max-h-80 overflow-auto border">
                <table className="w-full text-sm">
                  <thead className="sticky top-0 bg-muted/70">
                    <tr>
                      <th className="p-2 text-left">Row</th><th className="p-2 text-left">Product</th>
                      <th className="p-2 text-left">SKU</th><th className="p-2 text-left">Changes</th><th className="p-2 text-left">Status</th>
                    </tr>
                  </thead>
                  <tbody>
                    {plannedRows.slice(0, 100).map((row) => (
                      <tr key={`${row.rowNumber}-${row.sku}`} className="border-t">
                        <td className="p-2">{row.rowNumber}</td>
                        <td className="p-2">{row.product?.name ?? row.updates.name ?? "—"}</td>
                        <td className="p-2 font-mono text-xs">{row.sku || "—"}</td>
                        <td className="p-2">{Object.entries(row.updates).map(([field, value]) => `${field}: ${String(value)}`).join(" · ") || "—"}</td>
                        <td className="p-2">
                          {row.status === "update" ? <Badge variant="default" className="gap-1"><CheckCircle2 className="h-3 w-3" />Ready</Badge> :
                            row.status === "not-found" ? <Badge variant="secondary">SKU not found</Badge> :
                              <span className="flex items-center gap-1 text-destructive"><AlertCircle className="h-4 w-4" />{row.errors.join(", ")}</span>}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
                {plannedRows.length > 100 && <p className="p-2 text-center text-xs text-muted-foreground">Showing 100 of {plannedRows.length} rows.</p>}
              </div>
            </>
          )}
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={() => handleOpenChange(false)}>Cancel</Button>
          <Button onClick={applyUpdates} disabled={matchingRows.length === 0 || isSaving} className="gap-2">
            <CheckCircle2 className="h-4 w-4" />{isSaving ? "Saving…" : `Update ${matchingRows.length} products`}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}