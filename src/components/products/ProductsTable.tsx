import { useState } from "react";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { MoreHorizontal, Edit, Trash2, Package, AlertTriangle, Check, X } from "lucide-react";
import { Product, Supplier } from "@/types";
import { AddProductForm } from "./AddProductForm";
import { DeleteProductDialog } from "./DeleteProductDialog";
import { productStorage, settingsStorage } from "@/lib/storage";
import { SyncStatusBadge } from "@/components/sync/SyncStatusBadge";
import { syncManager } from "@/lib/syncManager";
import { logAuditEvent } from "@/lib/auditLog";
import { useToast } from "@/hooks/use-toast";
import { isRtl, localizedName, useProductLanguage } from "@/lib/productLanguage";

interface ProductsTableProps {
  products: Product[];
  suppliers: Supplier[];
  onProductUpdate: () => void;
}

export function ProductsTable({ products, suppliers, onProductUpdate }: ProductsTableProps) {
  const [productLanguage] = useProductLanguage();
  const [editingProduct, setEditingProduct] = useState<Product | undefined>();
  const [deletingProduct, setDeletingProduct] = useState<Product | undefined>();
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [isDeleteOpen, setIsDeleteOpen] = useState(false);
  const [quickEditId, setQuickEditId] = useState<string | null>(null);
  const [draftPrice, setDraftPrice] = useState("");
  const [draftCost, setDraftCost] = useState("");
  const [draftStock, setDraftStock] = useState("");
  const { toast } = useToast();
  
  const settings = settingsStorage.get();

  const handleEdit = (product: Product) => {
    setEditingProduct(product);
    setIsFormOpen(true);
  };

  const handleDelete = (product: Product) => {
    setDeletingProduct(product);
    setIsDeleteOpen(true);
  };

  const startQuickEdit = (product: Product) => {
    setQuickEditId(product.id);
    setDraftPrice(String(product.price));
    setDraftCost(String(product.cost));
    setDraftStock(String(product.stock));
  };

  const cancelQuickEdit = () => {
    setQuickEditId(null);
    setDraftPrice("");
    setDraftCost("");
    setDraftStock("");
  };

  const saveQuickEdit = (product: Product) => {
    const price = Number(draftPrice);
    const stock = Number(draftStock);
    const cost = Number(draftCost);
    if (!draftCost.trim() || !Number.isFinite(cost) || cost < 0) {
      toast({ title: "Check the Purchase Price", description: "Enter a purchase price of zero or more.", variant: "destructive" });
      return;
    }
    if (!draftPrice.trim() || !Number.isFinite(price) || price <= 0) {
      toast({ title: "Check the price", description: "Enter a price greater than zero.", variant: "destructive" });
      return;
    }
    if (!draftStock.trim() || !Number.isFinite(stock) || stock < 0) {
      toast({ title: "Check the quantity", description: "Enter a quantity of zero or more.", variant: "destructive" });
      return;
    }

    const updated = productStorage.update(product.id, { price, cost, stock });
    if (!updated) {
      toast({ title: "Update failed", description: "This product could not be updated.", variant: "destructive" });
      return;
    }

    void logAuditEvent("product_updated", {
      product_name: updated.name,
      sku: updated.sku,
      source: "quick_price_quantity_edit",
      before: { price: product.price, cost: product.cost, stock: product.stock },
      after: { price, cost, stock },
    });
    syncManager.syncProducts();
    onProductUpdate();
    cancelQuickEdit();
    toast({ title: "Product updated", description: `${updated.name} price and quantity were saved.` });
  };

  const handleFormClose = () => {
    setIsFormOpen(false);
    setEditingProduct(undefined);
  };

  const handleDeleteClose = () => {
    setIsDeleteOpen(false);
    setDeletingProduct(undefined);
  };

  const getSupplierName = (supplierId?: string) => {
    if (!supplierId) return '-';
    const supplier = suppliers.find(s => s.id === supplierId);
    return supplier?.name || 'Unknown';
  };

  const formatCurrency = (amount: number) => {
    return new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency: settings.currency,
    }).format(amount);
  };

  const getStockStatus = (product: Product) => {
    if (product.stock === 0) {
      return { status: 'Out of Stock', variant: 'destructive' as const, icon: <AlertTriangle className="h-3 w-3" /> };
    } else if (product.stock <= product.minStock) {
      return { status: 'Low Stock', variant: 'secondary' as const, icon: <AlertTriangle className="h-3 w-3" /> };
    }
    return { status: 'In Stock', variant: 'default' as const, icon: <Package className="h-3 w-3" /> };
  };

  if (products.length === 0) {
    return (
      <Card className="animate-fade-in">
        <CardContent className="flex flex-col items-center justify-center py-12">
          <Package className="h-12 w-12 text-muted-foreground mb-4" />
          <h3 className="text-lg font-semibold text-foreground mb-2">No Products Found</h3>
          <p className="text-muted-foreground text-center mb-4">
            No products match your current filters. Try adjusting your search criteria.
          </p>
        </CardContent>
      </Card>
    );
  }

  const DesktopTable = (
    <Card className="hidden md:block animate-fade-in">
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Package className="h-5 w-5" />
          Products ({products.length})
        </CardTitle>
      </CardHeader>
      <CardContent>
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Product</TableHead>
              <TableHead>Category</TableHead>
              <TableHead>SKU</TableHead>
              <TableHead>Sale Price</TableHead>
              <TableHead>Purchase Price</TableHead>
              <TableHead>On hand</TableHead>
              <TableHead>Status</TableHead>
              <TableHead>Supplier</TableHead>
              <TableHead className="w-[70px]">Actions</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {products.map((product) => {
              const stockStatus = getStockStatus(product);
              const isQuickEditing = quickEditId === product.id;
              return (
                <TableRow key={product.id} className="hover:bg-muted/50 transition-colors">
                  <TableCell>
                    <div className="flex items-start gap-2">
                      <div>
                        <div className="font-medium" dir={isRtl(productLanguage) ? "rtl" : undefined}>{localizedName(product, productLanguage)}</div>
                        {productLanguage !== "en" && localizedName(product, productLanguage) !== product.name && <div className="text-xs text-muted-foreground">{product.name}</div>}
                        {product.description && (
                          <div className="text-sm text-muted-foreground truncate max-w-[200px]">
                            {product.description}
                          </div>
                        )}
                      </div>
                      <SyncStatusBadge recordId={product.id} dataType="products" />
                    </div>
                  </TableCell>
                  <TableCell>
                    <Badge variant="outline">{product.category}</Badge>
                  </TableCell>
                  <TableCell className="font-mono text-sm">{product.sku}</TableCell>
                  <TableCell className="font-medium">
                    {isQuickEditing ? (
                      <Input aria-label={`Sale Price for ${product.name}`} type="number" min="0.01" step="0.01" value={draftPrice} onChange={(event) => setDraftPrice(event.target.value)} className="w-28" />
                    ) : formatCurrency(product.price)}
                  </TableCell>
                  <TableCell className="font-medium">
                    {isQuickEditing ? <Input aria-label={`Purchase Price for ${product.name}`} type="number" min="0" step="0.01" value={draftCost} onChange={e => setDraftCost(e.target.value)} className="w-28" /> : formatCurrency(product.cost)}
                  </TableCell>
                  <TableCell>
                    <div className="flex items-center gap-2">
                      {isQuickEditing ? (
                        <Input aria-label={`Quantity for ${product.name}`} type="number" min="0" step="0.001" value={draftStock} onChange={(event) => setDraftStock(event.target.value)} className="w-24" />
                      ) : <span>{product.stock} {product.unit}</span>}
                      {!isQuickEditing && stockStatus.icon}
                    </div>
                  </TableCell>
                  <TableCell>
                    <div className="flex flex-col gap-1">
                      <Badge variant={stockStatus.variant} className="w-fit">
                        {stockStatus.status}
                      </Badge>
                      {!product.isActive && (
                        <Badge variant="secondary" className="w-fit">
                          Inactive
                        </Badge>
                      )}
                    </div>
                  </TableCell>
                  <TableCell>{getSupplierName(product.supplierId)}</TableCell>
                  <TableCell>
                    {isQuickEditing ? (
                      <div className="flex items-center gap-1">
                        <Button variant="ghost" size="icon" aria-label={`Save price and quantity for ${product.name}`} onClick={() => saveQuickEdit(product)}><Check className="h-4 w-4" /></Button>
                        <Button variant="ghost" size="icon" aria-label={`Cancel edits for ${product.name}`} onClick={cancelQuickEdit}><X className="h-4 w-4" /></Button>
                      </div>
                    ) : (
                    <DropdownMenu>
                      <DropdownMenuTrigger asChild>
                        <Button variant="ghost" size="sm" className="h-8 w-8 p-0 hover-scale" aria-label={`Actions for ${product.name}`}>
                          <MoreHorizontal className="h-4 w-4" />
                        </Button>
                      </DropdownMenuTrigger>
                      <DropdownMenuContent align="end" className="animate-scale-in">
                        <DropdownMenuItem onClick={() => startQuickEdit(product)}>
                          <Edit className="mr-2 h-4 w-4" />
                          Quick edit price & quantity
                        </DropdownMenuItem>
                        <DropdownMenuItem onClick={() => handleEdit(product)}>
                          <Edit className="mr-2 h-4 w-4" />
                          Edit
                        </DropdownMenuItem>
                        <DropdownMenuSeparator />
                        <DropdownMenuItem 
                          onClick={() => handleDelete(product)}
                          className="text-destructive focus:text-destructive"
                        >
                          <Trash2 className="mr-2 h-4 w-4" />
                          Delete
                        </DropdownMenuItem>
                      </DropdownMenuContent>
                    </DropdownMenu>
                    )}
                  </TableCell>
                </TableRow>
              );
            })}
          </TableBody>
        </Table>
      </CardContent>
    </Card>
  );

  const MobileCards = (
    <div className="md:hidden space-y-4 animate-fade-in">
      {products.map((product) => {
        const stockStatus = getStockStatus(product);
        const isQuickEditing = quickEditId === product.id;
        return (
          <Card key={product.id} className="hover:shadow-card-custom transition-shadow">
            <CardContent className="p-4">
              <div className="flex justify-between items-start mb-3">
                <div className="flex-1">
                  <div className="flex items-center gap-2">
                    <h3 className="font-semibold text-lg" dir={isRtl(productLanguage) ? "rtl" : undefined}>{localizedName(product, productLanguage)}</h3>
                    <SyncStatusBadge recordId={product.id} dataType="products" />
                  </div>
                  <div className="flex items-center gap-2 mt-1">
                    <Badge variant="outline">{product.category}</Badge>
                    <Badge variant={stockStatus.variant} className="flex items-center gap-1">
                      {stockStatus.icon}
                      {stockStatus.status}
                    </Badge>
                  </div>
                </div>
                {isQuickEditing ? (
                  <div className="flex items-center gap-1">
                    <Button variant="ghost" size="icon" aria-label={`Save price and quantity for ${product.name}`} onClick={() => saveQuickEdit(product)}><Check className="h-4 w-4" /></Button>
                    <Button variant="ghost" size="icon" aria-label={`Cancel edits for ${product.name}`} onClick={cancelQuickEdit}><X className="h-4 w-4" /></Button>
                  </div>
                ) : <DropdownMenu>
                  <DropdownMenuTrigger asChild>
                    <Button variant="ghost" size="sm" className="h-8 w-8 p-0 hover-scale" aria-label={`Actions for ${product.name}`}>
                      <MoreHorizontal className="h-4 w-4" />
                    </Button>
                  </DropdownMenuTrigger>
                  <DropdownMenuContent align="end" className="animate-scale-in">
                      <DropdownMenuItem onClick={() => startQuickEdit(product)}>
                        <Edit className="mr-2 h-4 w-4" />
                        Quick edit price & quantity
                      </DropdownMenuItem>
                    <DropdownMenuItem onClick={() => handleEdit(product)}>
                      <Edit className="mr-2 h-4 w-4" />
                      Edit
                    </DropdownMenuItem>
                    <DropdownMenuSeparator />
                    <DropdownMenuItem 
                      onClick={() => handleDelete(product)}
                      className="text-destructive focus:text-destructive"
                    >
                      <Trash2 className="mr-2 h-4 w-4" />
                      Delete
                    </DropdownMenuItem>
                  </DropdownMenuContent>
                </DropdownMenu>}
              </div>

              <div className="grid grid-cols-2 gap-4 text-sm">
                <div>
                  <p className="text-muted-foreground">SKU</p>
                  <p className="font-mono">{product.sku}</p>
                </div>
                <div>
                  <p className="text-muted-foreground">Sale Price</p>
                  {isQuickEditing ? (
                    <Input aria-label={`Sale Price for ${product.name}`} type="number" min="0.01" step="0.01" value={draftPrice} onChange={(event) => setDraftPrice(event.target.value)} />
                  ) : <p className="font-medium">{formatCurrency(product.price)}</p>}
                </div>
                <div>
                  <p className="text-muted-foreground">Purchase Price</p>
                  {isQuickEditing ? <Input aria-label={`Purchase Price for ${product.name}`} type="number" min="0" step="0.01" value={draftCost} onChange={e => setDraftCost(e.target.value)} /> : <p className="font-medium">{formatCurrency(product.cost)}</p>}
                </div>
                <div>
                  <p className="text-muted-foreground">On hand</p>
                  {isQuickEditing ? (
                    <Input aria-label={`Quantity for ${product.name}`} type="number" min="0" step="0.001" value={draftStock} onChange={(event) => setDraftStock(event.target.value)} />
                  ) : <p>{product.stock} {product.unit}</p>}
                </div>
                <div>
                  <p className="text-muted-foreground">Supplier</p>
                  <p>{getSupplierName(product.supplierId)}</p>
                </div>
              </div>

              {product.description && (
                <div className="mt-3 pt-3 border-t">
                  <p className="text-sm text-muted-foreground">{product.description}</p>
                </div>
              )}

              {!product.isActive && (
                <div className="mt-3">
                  <Badge variant="secondary">
                    Inactive Product
                  </Badge>
                </div>
              )}
            </CardContent>
          </Card>
        );
      })}
    </div>
  );

  return (
    <>
      {DesktopTable}
      {MobileCards}

      <AddProductForm
        open={isFormOpen}
        onOpenChange={handleFormClose}
        product={editingProduct}
        onProductSaved={onProductUpdate}
      />

      <DeleteProductDialog
        open={isDeleteOpen}
        onOpenChange={handleDeleteClose}
        product={deletingProduct}
        onProductDeleted={onProductUpdate}
      />
    </>
  );
}