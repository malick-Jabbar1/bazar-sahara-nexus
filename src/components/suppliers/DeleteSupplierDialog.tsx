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
}

export function DeleteSupplierDialog({
  open,
  onOpenChange,
  supplier,
  onSupplierDeleted,
}: DeleteSupplierDialogProps) {
  const { toast } = useToast();

  const handleDelete = () => {
    if (!supplier) return;

    try {
      if (!supplierStorage.delete(supplier.id)) throw new Error("Supplier deletion was not saved.");
      syncManager.syncSuppliers();
      
      toast({
        title: "Supplier Deleted",
        description: `${supplier.name} has been deleted successfully.`,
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
          <AlertDialogTitle>Delete Supplier</AlertDialogTitle>
          <AlertDialogDescription>
            Are you sure you want to delete <strong>{supplier.name}</strong>?
            This action cannot be undone and will permanently remove the supplier
            from your system.
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>Cancel</AlertDialogCancel>
          <AlertDialogAction onClick={handleDelete} className="bg-destructive text-destructive-foreground hover:bg-destructive/90">
            Delete Supplier
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}