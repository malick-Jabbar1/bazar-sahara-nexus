import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { LoyaltyTransaction } from "@/types";
import { format } from "date-fns";
import { customerStorage } from "@/lib/storage";

interface LoyaltyTransactionsTableProps {
  transactions: LoyaltyTransaction[];
}

export function LoyaltyTransactionsTable({ transactions }: LoyaltyTransactionsTableProps) {
  const customers = customerStorage.getAll();
  
  const getCustomerName = (customerId: string) => {
    const customer = customers.find(c => c.id === customerId);
    return customer?.name || 'Unknown';
  };

  return (
    <div className="overflow-x-auto">
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>Date</TableHead>
            <TableHead>Customer</TableHead>
            <TableHead>Type</TableHead>
            <TableHead>Points</TableHead>
            <TableHead>Description</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {transactions.length === 0 ? (
            <TableRow>
              <TableCell colSpan={5} className="text-center text-muted-foreground">
                No transactions yet
              </TableCell>
            </TableRow>
          ) : (
            transactions
              .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
              .map((transaction) => (
                <TableRow key={transaction.id}>
                  <TableCell>
                    {format(new Date(transaction.createdAt), 'MMM dd, yyyy HH:mm')}
                  </TableCell>
                  <TableCell>{getCustomerName(transaction.customerId)}</TableCell>
                  <TableCell>
                    <Badge variant={transaction.type === 'earned' ? 'default' : 'secondary'}>
                      {transaction.type}
                    </Badge>
                  </TableCell>
                  <TableCell className={transaction.type === 'earned' ? 'text-green-600' : 'text-red-600'}>
                    {transaction.type === 'earned' ? '+' : '-'}{transaction.points}
                  </TableCell>
                  <TableCell className="text-sm text-muted-foreground">
                    {transaction.description}
                  </TableCell>
                </TableRow>
              ))
          )}
        </TableBody>
      </Table>
    </div>
  );
}
