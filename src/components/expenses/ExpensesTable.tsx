import { useState } from 'react';
import { format } from 'date-fns';
import { MoreHorizontal, Trash2, CheckCircle, Printer } from 'lucide-react';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '@/components/ui/dropdown-menu';
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from '@/components/ui/alert-dialog';
import { expenseStorage } from '@/lib/storage';
import { Expense } from '@/types';
import { toast } from '@/hooks/use-toast';
import { PrintExpenseButton } from '@/components/print/PrintExpense';


interface ExpensesTableProps {
  onUpdate?: () => void;
}

export const ExpensesTable = ({ onUpdate }: ExpensesTableProps) => {
  const [expenses, setExpenses] = useState<Expense[]>(expenseStorage.getAll());
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);
  const [selectedExpense, setSelectedExpense] = useState<Expense | null>(null);

  const handleDelete = () => {
    if (!selectedExpense) return;

    expenseStorage.delete(selectedExpense.id);
    setExpenses(expenseStorage.getAll());
    setDeleteDialogOpen(false);
    setSelectedExpense(null);
    onUpdate?.();

    toast({
      title: 'Success',
      description: 'Expense deleted successfully',
    });
  };

  const handleMarkAsPaid = (expense: Expense) => {
    expenseStorage.update(expense.id, { status: 'paid' });
    setExpenses(expenseStorage.getAll());
    onUpdate?.();

    toast({
      title: 'Success',
      description: 'Expense marked as paid',
    });
  };

  const getStatusBadge = (status: Expense['status']) => {
    const variants = {
      paid: 'default',
      pending: 'secondary',
      approved: 'outline',
    } as const;

    return <Badge variant={variants[status]}>{status}</Badge>;
  };

  const getCategoryLabel = (category: string) => {
    return category.charAt(0).toUpperCase() + category.slice(1);
  };

  return (
    <>
      <div className="rounded-md border">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Expense #</TableHead>
              <TableHead>Date</TableHead>
              <TableHead>Category</TableHead>
              <TableHead>Description</TableHead>
              <TableHead>Supplier</TableHead>
              <TableHead>Amount</TableHead>
              <TableHead>Payment</TableHead>
              <TableHead>Status</TableHead>
              <TableHead className="text-right">Actions</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {expenses.length === 0 ? (
              <TableRow>
                <TableCell colSpan={9} className="text-center text-muted-foreground">
                  No expenses recorded yet
                </TableCell>
              </TableRow>
            ) : (
              expenses.map((expense) => (
                <TableRow key={expense.id}>
                  <TableCell className="font-medium">{expense.expenseNumber}</TableCell>
                  <TableCell>{format(new Date(expense.date), 'dd/MM/yyyy')}</TableCell>
                  <TableCell>{getCategoryLabel(expense.category)}</TableCell>
                  <TableCell className="max-w-[200px] truncate">{expense.description}</TableCell>
                  <TableCell>{expense.supplierName || '-'}</TableCell>
                  <TableCell>PKR {expense.amount.toLocaleString()}</TableCell>
                  <TableCell>{expense.paymentMethod}</TableCell>
                  <TableCell>{getStatusBadge(expense.status)}</TableCell>
                  <TableCell className="text-right">
                    <DropdownMenu>
                      <DropdownMenuTrigger asChild>
                        <Button variant="ghost" className="h-8 w-8 p-0">
                          <MoreHorizontal className="h-4 w-4" />
                        </Button>
                      </DropdownMenuTrigger>
                      <DropdownMenuContent align="end">
                        <DropdownMenuItem asChild>
                          <div className="flex items-center">
                            <PrintExpenseButton expense={expense} />
                          </div>
                        </DropdownMenuItem>
                        {expense.status !== 'paid' && (
                          <DropdownMenuItem onClick={() => handleMarkAsPaid(expense)}>
                            <CheckCircle className="mr-2 h-4 w-4" />
                            Mark as Paid
                          </DropdownMenuItem>
                        )}
                        <DropdownMenuItem
                          onClick={() => {
                            setSelectedExpense(expense);
                            setDeleteDialogOpen(true);
                          }}
                          className="text-destructive"
                        >
                          <Trash2 className="mr-2 h-4 w-4" />
                          Delete
                        </DropdownMenuItem>
                      </DropdownMenuContent>
                    </DropdownMenu>
                  </TableCell>
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>
      </div>

      <AlertDialog open={deleteDialogOpen} onOpenChange={setDeleteDialogOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete Expense</AlertDialogTitle>
            <AlertDialogDescription>
              Are you sure you want to delete this expense record? This action cannot be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction onClick={handleDelete} className="bg-destructive text-destructive-foreground">
              Delete
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
};
