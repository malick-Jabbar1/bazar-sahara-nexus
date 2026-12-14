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
import { Supplier } from "@/types";
import { supplierStorage } from "@/lib/storage";
import { useToast } from "@/hooks/use-toast";

interface DeleteSupplierDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  supplier?: Supplier;
  onSupplierDeleted: () => void;
  deactivate?: boolean;
}

export function DeleteSupplierDialog({
  open,
  onOpenChange,
  supplier,
  onSupplierDeleted,
  deactivate = false,
}: DeleteSupplierDialogProps) {
  const { toast } = useToast();

  const handleDelete = () => {
    if (!supplier) return;

    try {
      if (deactivate) {
        if (!supplierStorage.update(supplier.id, { isActive: false })) throw new Error("Supplier changes were not saved.");
      } else {
        if (!supplierStorage.delete(supplier.id)) throw new Error("Supplier deletion was not saved.");
        syncManager.syncProducts();
      }
      syncManager.syncSuppliers();
      
      toast({
        title: deactivate ? "Supplier Inactive" : "Supplier Deleted",
        description: deactivate ? `${supplier.name} is inactive. Its history and balance are preserved.` : `${supplier.name} has been deleted successfully.`,
      });
      
      onSupplierDeleted();
      onOpenChange(false);
    } catch (error) {
      toast({
        title: "Error",
        description: error instanceof Error ? error.message : "Failed to delete supplier",
        variant: "destructive",
      });
    }
  };

  if (!supplier) return null;

  return (
    <AlertDialog open={open} onOpenChange={onOpenChange}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>{deactivate ? "Mark Supplier Inactive" : "Delete Supplier"}</AlertDialogTitle>
          <AlertDialogDescription>
            {deactivate ? <>
              Mark <strong>{supplier.name}</strong> inactive? Bills, payments, purchase history and balances remain available.
              Use the Active only filter to hide inactive suppliers. You can reactivate it through Edit.
            </> : <>
              Permanently delete <strong>{supplier.name}</strong>? This cannot be undone.
              Linked products become unassigned; their stock and prices stay unchanged.
              Suppliers with bills, payments, purchases or expenses must be marked inactive instead.
            </>}
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>Cancel</AlertDialogCancel>
          <AlertDialogAction onClick={handleDelete} className="bg-destructive text-destructive-foreground hover:bg-destructive/90">
            {deactivate ? "Mark Inactive" : "Delete Supplier"}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}