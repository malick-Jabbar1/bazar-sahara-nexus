import { memo, useState, useMemo, useCallback, type KeyboardEvent } from "react";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { MoreHorizontal, Edit, Trash2, Package, Check, X } from "lucide-react";
import { Product, Supplier } from "@/types";
import { AddProductForm } from "./AddProductForm";
import { DeleteProductDialog } from "./DeleteProductDialog";
import { productStorage, settingsStorage } from "@/lib/storage";
import { SyncStatusBadge } from "@/components/sync/SyncStatusBadge";
import { syncManager } from "@/lib/syncManager";
import { logAuditEvent } from "@/lib/auditLog";
import { useToast } from "@/hooks/use-toast";
import { isRtl, localizedName, useProductLanguage } from "@/lib/productLanguage";
import { useIsMobile } from "@/hooks/use-mobile";
import { Checkbox } from "@/components/ui/checkbox";
import { AlertDialog, AlertDialogContent, AlertDialogHeader, AlertDialogTitle, AlertDialogDescription, AlertDialogFooter, AlertDialogCancel, AlertDialogAction } from "@/components/ui/alert-dialog";
import { deleteProducts } from "@/lib/bulkProductDelete";
import { parseQuickProductEdit } from "@/lib/quickProductEdit";

interface ProductsTableProps { products: Product[]; suppliers: Supplier[]; onProductUpdate: () => void }
interface RowProps { selected: boolean; onSelect: (id: string) => void; product: Product; supplier: string; language: string; mobile: boolean; money: Intl.NumberFormat; onEdit: (p: Product) => void; onDelete: (p: Product) => void; onSaved: () => void }

// Drafts belong to this row: typing never renders the catalog or sibling rows.
const ProductRow = memo(function ProductRow({ selected, onSelect, product, supplier, language, mobile, money, onEdit, onDelete, onSaved }: RowProps) {
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState({ price: "", cost: "", stock: "" });
  const [error, setError] = useState("");
  const { toast } = useToast();
  const start = () => { setDraft({ price: String(product.price), cost: String(product.cost), stock: String(product.stock) }); setError(""); setEditing(true); };
  const save = () => {
    try {
      const values = parseQuickProductEdit(draft);
      const updated = productStorage.update(product.id, values);
      if (!updated) throw new Error("Could not save this product on this device.");
      setEditing(false); setError(""); onSaved();
      // Persist first; network work starts after the edit closes, without blocking typing.
      setTimeout(() => { syncManager.syncProducts(); void logAuditEvent("product_updated", { product_name: product.name, sku: product.sku, source: "quick_price_quantity_edit", before: { price: product.price, cost: product.cost, stock: product.stock }, after: values }); }, 0);
      toast({ title: "Product updated", description: `${updated.name} price and quantity were saved.` });
    } catch (e) { setError(e instanceof Error ? e.message : "Update failed."); }
  };
  const key = (e: KeyboardEvent) => { if (e.key === "Enter") { e.preventDefault(); save(); } if (e.key === "Escape") { setEditing(false); setError(""); } };
  const input = (field: "price" | "cost" | "stock", label: string) => <Input autoFocus={field === "price"} aria-label={`${label} for ${product.name}`} type="number" min={field === "price" ? "0.01" : "0"} step={field === "stock" ? "0.001" : "0.01"} value={draft[field]} onChange={e => setDraft(d => ({ ...d, [field]: e.target.value }))} onKeyDown={key} className="min-w-20 w-full" />;
  const status = product.stock === 0 ? "Out of Stock" : product.stock <= product.minStock ? "Low Stock" : "In Stock";
  const badge = <div className="flex flex-wrap gap-1"><Badge variant={product.stock === 0 ? "destructive" : product.stock <= product.minStock ? "secondary" : "default"}>{status}</Badge>{!product.isActive && <Badge variant="secondary">Inactive</Badge>}</div>;
  const name = <div><div className="font-medium" dir={isRtl(language) ? "rtl" : undefined}>{localizedName(product, language)}</div>{language !== "en" && localizedName(product, language) !== product.name && <div className="text-xs text-muted-foreground">{product.name}</div>}{product.description && <p className="text-xs text-muted-foreground max-w-[200px] truncate">{product.description}</p>}<SyncStatusBadge recordId={product.id} dataType="products" /></div>;
  const actions = <div className="flex items-center gap-1">{editing ? <><Button variant="ghost" size="icon" aria-label={`Save price and quantity for ${product.name}`} onClick={save}><Check className="h-4 w-4" /></Button><Button variant="ghost" size="icon" aria-label={`Cancel edits for ${product.name}`} onClick={() => { setEditing(false); setError(""); }}><X className="h-4 w-4" /></Button></> : <><Button variant="ghost" size="icon" aria-label={`Quick edit ${product.name}`} title="Quick edit price & quantity" onClick={start}><Edit className="h-4 w-4" /></Button><Button variant="ghost" size="icon" className="text-destructive" aria-label={`Delete ${product.name}`} title="Delete product" onClick={() => onDelete(product)}><Trash2 className="h-4 w-4" /></Button><DropdownMenu><DropdownMenuTrigger asChild><Button variant="ghost" size="icon" aria-label={`Actions for ${product.name}`}><MoreHorizontal className="h-4 w-4" /></Button></DropdownMenuTrigger><DropdownMenuContent align="end"><DropdownMenuItem onClick={start}>Quick edit price & quantity</DropdownMenuItem><DropdownMenuItem onClick={() => onEdit(product)}>Edit</DropdownMenuItem><DropdownMenuSeparator /><DropdownMenuItem className="text-destructive" onClick={() => onDelete(product)}>Delete</DropdownMenuItem></DropdownMenuContent></DropdownMenu></>}</div>;
  const selection = <Checkbox checked={selected} aria-label={`Select ${product.name}`} onCheckedChange={() => onSelect(product.id)} />;
  if (mobile) return <Card><CardContent className="p-4 space-y-3"><div className="flex justify-between gap-2"><div className="flex gap-3 items-start">{selection}{name}</div>{actions}</div>{badge}<div className="grid grid-cols-2 gap-3 text-sm"><div>SKU<p>{product.sku}</p></div><div>Category<p>{product.category}</p></div><div>Sale Price{editing ? input("price", "Sale Price") : <p>{money.format(product.price)}</p>}</div><div>Purchase Price{editing ? input("cost", "Purchase Price") : <p>{money.format(product.cost)}</p>}</div><div>On hand{editing ? input("stock", "Quantity") : <p>{product.stock} {product.unit}</p>}</div><div>Supplier<p>{supplier}</p></div></div>{error && <p role="alert" className="text-sm text-destructive">{error}</p>}</CardContent></Card>;
  return <TableRow><TableCell>{selection}</TableCell><TableCell>{name}</TableCell><TableCell><Badge variant="outline">{product.category}</Badge></TableCell><TableCell>{product.sku}</TableCell><TableCell>{editing ? input("price", "Sale Price") : money.format(product.price)}</TableCell><TableCell>{editing ? input("cost", "Purchase Price") : money.format(product.cost)}</TableCell><TableCell>{editing ? input("stock", "Quantity") : `${product.stock} ${product.unit}`}</TableCell><TableCell>{badge}</TableCell><TableCell>{supplier}</TableCell><TableCell>{actions}{error && <p role="alert" className="text-sm text-destructive">{error}</p>}</TableCell></TableRow>;
});

export function ProductsTable({ products, suppliers, onProductUpdate }: ProductsTableProps) {
  const [language] = useProductLanguage();
  const mobile = useIsMobile();
  const [editingProduct, setEditingProduct] = useState<Product>();
  const [deletingProduct, setDeletingProduct] = useState<Product>();
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [bulkOpen, setBulkOpen] = useState(false);
  const { toast } = useToast();
  const select = useCallback((id: string) => setSelected(prev => { const next = new Set(prev); if (next.has(id)) next.delete(id); else next.add(id); return next; }), []);
  const selectedProducts = products.filter(p => selected.has(p.id));
  const bulkDelete = () => {
    const result = deleteProducts(selectedProducts.map(p => p.id), productStorage.delete);
    if (result.deleted.length) {
      void syncManager.syncProducts();
      for (const id of result.deleted) { const p = selectedProducts.find(p => p.id === id)!; void logAuditEvent("product_deleted", { product_name: p.name, sku: p.sku, source: "bulk_delete" }); }
    }
    setSelected(new Set(result.failed)); onProductUpdate(); setBulkOpen(false);
    toast({ title: result.failed.length ? "Some products could not be deleted" : "Products deleted", description: `${result.deleted.length} deleted${result.failed.length ? `; ${result.failed.length} remain selected. Try again.` : ". Historical invoices and debts are preserved."}`, variant: result.failed.length ? "destructive" : "default" });
  };
  const [page, setPage] = useState(1);
  const currency = settingsStorage.get().currency;
  const money = useMemo(() => new Intl.NumberFormat("en-US", { style: "currency", currency, minimumFractionDigits: 2, maximumFractionDigits: 2 }), [currency]);
  const supplierNames = useMemo(() => new Map(suppliers.map(s => [s.id, s.name])), [suppliers]);
  const edit = useCallback((p: Product) => setEditingProduct(p), []);
  const remove = useCallback((p: Product) => setDeletingProduct(p), []);
  const totalPages = Math.max(1, Math.ceil(products.length / 50));
  const currentPage = Math.min(page, totalPages);
  const visible = products.slice((currentPage - 1) * 50, currentPage * 50);
  const rows = visible.map(product => <ProductRow selected={selected.has(product.id)} onSelect={select} key={product.id} product={product} supplier={product.supplierId ? supplierNames.get(product.supplierId) ?? "Unknown" : "-"} language={language} mobile={mobile} money={money} onEdit={edit} onDelete={remove} onSaved={onProductUpdate} />);
  return <div className="space-y-4">{products.length > 0 && <div className="flex flex-wrap items-center gap-3 rounded-lg border border-primary/30 p-3"><label className="flex items-center gap-2"><Checkbox aria-label="Select all filtered products" checked={selectedProducts.length === products.length ? true : selectedProducts.length ? "indeterminate" : false} onCheckedChange={v => setSelected(v === true ? new Set(products.map(p => p.id)) : new Set())} />Select all filtered products ({products.length})</label><span>{selectedProducts.length} selected</span><Button variant="outline" onClick={() => setSelected(new Set())} disabled={!selectedProducts.length}>Deselect all</Button><Button variant="destructive" disabled={!selectedProducts.length} onClick={() => setBulkOpen(true)}>Delete selected ({selectedProducts.length})</Button></div>}{products.length === 0 ? <Card><CardContent className="py-12 text-center"><Package className="mx-auto h-10 w-10 mb-3" /><h3>No Products Found</h3><p className="text-muted-foreground">No products match your current filters.</p></CardContent></Card> : mobile ? <div className="space-y-4">{rows}</div> : <Card><CardHeader><CardTitle>Products ({products.length})</CardTitle></CardHeader><CardContent><Table><TableHeader><TableRow><TableHead>Select</TableHead>{["Product", "Category", "SKU", "Sale Price", "Purchase Price", "On hand", "Status", "Supplier", "Actions"].map(h => <TableHead key={h}>{h}</TableHead>)}</TableRow></TableHeader><TableBody>{rows}</TableBody></Table></CardContent></Card>}
    {products.length > 50 && <div className="flex items-center justify-end gap-3"><Button variant="outline" disabled={currentPage === 1} onClick={() => setPage(currentPage - 1)}>Previous products</Button><span>Page {currentPage} of {totalPages} · 50 per page</span><Button variant="outline" disabled={currentPage === totalPages} onClick={() => setPage(currentPage + 1)}>Next products</Button></div>}
    <AlertDialog open={bulkOpen} onOpenChange={setBulkOpen}><AlertDialogContent><AlertDialogHeader><AlertDialogTitle>Delete {selectedProducts.length} products?</AlertDialogTitle><AlertDialogDescription>This removes only these products from your store catalog. Existing sales, invoices and supplier debts are preserved. This is not a stock movement or refund and cannot be undone.</AlertDialogDescription></AlertDialogHeader><ul className="max-h-60 overflow-y-auto space-y-2">{selectedProducts.map(p => <li key={p.id}>{p.name} · {p.sku}{p.stock > 0 && <span className="block text-destructive">Warning: {p.stock} {p.unit} still in stock</span>}</li>)}</ul><AlertDialogFooter><AlertDialogCancel>Cancel</AlertDialogCancel><AlertDialogAction disabled={!selectedProducts.length} onClick={bulkDelete}>Confirm delete</AlertDialogAction></AlertDialogFooter></AlertDialogContent></AlertDialog>
    <AddProductForm open={!!editingProduct} onOpenChange={open => { if (!open) setEditingProduct(undefined); }} product={editingProduct} onProductSaved={onProductUpdate} />
    <DeleteProductDialog open={!!deletingProduct} onOpenChange={open => { if (!open) setDeletingProduct(undefined); }} product={deletingProduct} onProductDeleted={onProductUpdate} />
  </div>;
}
