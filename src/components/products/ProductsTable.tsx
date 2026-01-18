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
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { MoreHorizontal, Edit, Trash2, Package, AlertTriangle } from "lucide-react";
import { Product, Supplier } from "@/types";
import { AddProductForm } from "./AddProductForm";
import { DeleteProductDialog } from "./DeleteProductDialog";
import { settingsStorage } from "@/lib/storage";
import { SyncStatusBadge } from "@/components/sync/SyncStatusBadge";

interface ProductsTableProps {
  products: Product[];
  suppliers: Supplier[];
  onProductUpdate: () => void;
}

export function ProductsTable({ products, suppliers, onProductUpdate }: ProductsTableProps) {
  const [editingProduct, setEditingProduct] = useState<Product | undefined>();
  const [deletingProduct, setDeletingProduct] = useState<Product | undefined>();
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [isDeleteOpen, setIsDeleteOpen] = useState(false);
  
  const settings = settingsStorage.get();

  const handleEdit = (product: Product) => {
    setEditingProduct(product);
    setIsFormOpen(true);
  };

  const handleDelete = (product: Product) => {
    setDeletingProduct(product);
    setIsDeleteOpen(true);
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
              <TableHead>Price</TableHead>
              <TableHead>Stock</TableHead>
              <TableHead>Status</TableHead>
              <TableHead>Supplier</TableHead>
              <TableHead className="w-[70px]">Actions</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {products.map((product) => {
              const stockStatus = getStockStatus(product);
              return (
                <TableRow key={product.id} className="hover:bg-muted/50 transition-colors">
                  <TableCell>
                    <div className="flex items-start gap-2">
                      <div>
                        <div className="font-medium">{product.name}</div>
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
                  <TableCell className="font-medium">{formatCurrency(product.price)}</TableCell>
                  <TableCell>
                    <div className="flex items-center gap-2">
                      <span>{product.stock} {product.unit}</span>
                      {stockStatus.icon}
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
                    <DropdownMenu>
                      <DropdownMenuTrigger asChild>
                        <Button variant="ghost" size="sm" className="h-8 w-8 p-0 hover-scale">
                          <MoreHorizontal className="h-4 w-4" />
                        </Button>
                      </DropdownMenuTrigger>
                      <DropdownMenuContent align="end" className="animate-scale-in">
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
        return (
          <Card key={product.id} className="hover:shadow-card-custom transition-shadow">
            <CardContent className="p-4">
              <div className="flex justify-between items-start mb-3">
                <div className="flex-1">
                  <div className="flex items-center gap-2">
                    <h3 className="font-semibold text-lg">{product.name}</h3>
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
                <DropdownMenu>
                  <DropdownMenuTrigger asChild>
                    <Button variant="ghost" size="sm" className="h-8 w-8 p-0 hover-scale">
                      <MoreHorizontal className="h-4 w-4" />
                    </Button>
                  </DropdownMenuTrigger>
                  <DropdownMenuContent align="end" className="animate-scale-in">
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
              </div>

              <div className="grid grid-cols-2 gap-4 text-sm">
                <div>
                  <p className="text-muted-foreground">SKU</p>
                  <p className="font-mono">{product.sku}</p>
                </div>
                <div>
                  <p className="text-muted-foreground">Price</p>
                  <p className="font-medium">{formatCurrency(product.price)}</p>
                </div>
                <div>
                  <p className="text-muted-foreground">Stock</p>
                  <p>{product.stock} {product.unit}</p>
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