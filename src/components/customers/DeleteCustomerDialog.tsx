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
import { Customer } from "@/types";
import { customerStorage } from "@/lib/storage";
import { useToast } from "@/hooks/use-toast";
import { logAuditEvent } from "@/lib/auditLog";

interface DeleteCustomerDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  customer?: Customer;
  onCustomerDeleted: () => void;
}

export function DeleteCustomerDialog({
  open,
  onOpenChange,
  customer,
  onCustomerDeleted,
}: DeleteCustomerDialogProps) {
  const { toast } = useToast();

  const handleDelete = () => {
    if (!customer) return;

    try {
      customerStorage.delete(customer.id);
      logAuditEvent("customer_deleted", {
        customer_name: customer.name,
        email: customer.email,
      });
      
      toast({
        title: "Customer Deleted",
        description: `${customer.name} has been deleted successfully.`,
      });
      
      onCustomerDeleted();
      onOpenChange(false);
    } catch (error) {
      toast({
        title: "Error",
        description: "Failed to delete customer",
        variant: "destructive",
      });
    }
  };

  if (!customer) return null;

  return (
    <AlertDialog open={open} onOpenChange={onOpenChange}>
      <AlertDialogContent className="animate-scale-in">
        <AlertDialogHeader>
          <AlertDialogTitle>Delete Customer</AlertDialogTitle>
          <AlertDialogDescription>
            Are you sure you want to delete <strong>{customer.name}</strong>?
            This action cannot be undone.
            {customer.totalOrders > 0 && (
              <div className="mt-2 p-2 bg-warning/10 border border-warning/20 rounded text-warning-foreground">
                <strong>Warning:</strong> This customer has {customer.totalOrders} order
                {customer.totalOrders > 1 ? "s" : ""} in the system.
              </div>
            )}
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>Cancel</AlertDialogCancel>
          <AlertDialogAction 
            onClick={handleDelete} 
            className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
          >
            Delete Customer
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
