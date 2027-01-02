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
import { Employee } from "@/types";
import { employeeStorage } from "@/lib/employeeStorage";
import { useToast } from "@/hooks/use-toast";
import { salaryStorage } from "@/lib/salaryStorage";

interface DeleteEmployeeDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  employee?: Employee;
  onEmployeeDeleted: () => void;
}

export function DeleteEmployeeDialog({
  open,
  onOpenChange,
  employee,
  onEmployeeDeleted,
}: DeleteEmployeeDialogProps) {
  const { toast } = useToast();

  const handleDelete = () => {
    if (!employee) return;

    try {
      if (salaryStorage.hasHistory(employee.id)) throw new Error("salary history");
      employeeStorage.delete(employee.id);
      
      toast({
        title: "Employee Deleted",
        description: `${employee.name} has been deleted successfully.`,
      });
      
      onEmployeeDeleted();
      onOpenChange(false);
    } catch (error) {
      toast({
        title: "Error",
        description: "Failed to delete employee",
        variant: "destructive",
      });
    }
  };

  if (!employee) return null;
  // Salary entries are permanent evidence, so staff with a salary record are made Inactive instead of deleted.
  let hasSalaryHistory = true;
  try { hasSalaryHistory = salaryStorage.hasHistory(employee.id); } catch { hasSalaryHistory = true; }

  return (
    <AlertDialog open={open} onOpenChange={onOpenChange}>
      <AlertDialogContent className="animate-scale-in">
        <AlertDialogHeader>
          <AlertDialogTitle>Delete Employee</AlertDialogTitle>
          <AlertDialogDescription>
            {hasSalaryHistory ? (
              <><strong>{employee.name}</strong> has a salary record, so this employee cannot be deleted. Edit the employee and set Status to Inactive instead; the salary history stays.</>
            ) : (
              <>Are you sure you want to delete <strong>{employee.name}</strong>? This action cannot be undone.</>
            )}
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>Cancel</AlertDialogCancel>
          <AlertDialogAction 
            disabled={hasSalaryHistory}
            onClick={handleDelete} 
            className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
          >
            Delete Employee
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
