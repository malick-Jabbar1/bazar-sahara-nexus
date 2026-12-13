import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { syncManager } from "@/lib/syncManager";
import { Product } from "@/types";
import { productStorage } from "@/lib/storage";
import { useToast } from "@/hooks/use-toast";
import { logAuditEvent } from "@/lib/auditLog";

interface DeleteProductDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  product?: Product;
  onProductDeleted: () => void;
}

export function DeleteProductDialog({
  open,
  onOpenChange,
  product,
  onProductDeleted,
}: DeleteProductDialogProps) {
  const { toast } = useToast();

  const handleDelete = () => {
    if (!product) return;

    try {
      if (!productStorage.delete(product.id)) throw new Error("Deletion was not saved.");
      setTimeout(() => syncManager.syncProducts(), 0);
      void logAuditEvent("product_deleted", {
        product_name: product.name,
        sku: product.sku,
        category: product.category,
      });
      
      toast({
        title: "Product Deleted",
        description: `${product.name} has been deleted successfully.`,
      });
      
      onProductDeleted();
      onOpenChange(false);
    } catch (error) {
      toast({
        title: "Error",
        description: "Failed to delete product",
        variant: "destructive",
      });
    }
  };

  if (!product) return null;

  return (
    <AlertDialog open={open} onOpenChange={onOpenChange}>
      <AlertDialogContent className="animate-scale-in">
        <AlertDialogHeader>
          <AlertDialogTitle>Delete Product</AlertDialogTitle>
          <AlertDialogDescription>
            Are you sure you want to delete <strong>{product.name}</strong>?
            This removes the product from the catalog. Existing sales, invoices and supplier debts are preserved. This action cannot be undone.
            {product.stock > 0 && (
              <span className="block mt-2 p-2 bg-warning/10 border border-warning/20 rounded text-warning-foreground">
                <strong>Warning:</strong> This product still has {product.stock} {product.unit} in stock.
              </span>
            )}
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>Cancel</AlertDialogCancel>
          <AlertDialogAction 
            onClick={handleDelete} 
            className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
          >
            Delete Product
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}