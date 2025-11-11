import { useState } from "react";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { StockAdjustment } from "@/types";
import { Search, TrendingUp, TrendingDown } from "lucide-react";
import { Card } from "@/components/ui/card";

interface AdjustmentsTableProps {
  adjustments: StockAdjustment[];
  onAdjustmentUpdated: () => void;
}

export const AdjustmentsTable = ({ adjustments }: AdjustmentsTableProps) => {
  const [searchQuery, setSearchQuery] = useState("");

  const filteredAdjustments = adjustments.filter(adj =>
    adj.adjustmentNumber.toLowerCase().includes(searchQuery.toLowerCase()) ||
    adj.productName.toLowerCase().includes(searchQuery.toLowerCase()) ||
    adj.reason.toLowerCase().includes(searchQuery.toLowerCase())
  );

  const getReasonLabel = (reason: string) => {
    const labels: Record<string, string> = {
      damaged: 'Damaged Goods',
      theft: 'Theft',
      loss: 'Loss',
      found: 'Found Items',
      correction: 'Stock Correction',
      other: 'Other'
    };
    return labels[reason] || reason;
  };

  return (
    <div className="space-y-4">
      {/* Search */}
      <div className="relative">
        <Search className="absolute left-3 top-3 h-4 w-4 text-muted-foreground" />
        <Input
          placeholder="Search adjustments..."
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          className="pl-9"
        />
      </div>

      {/* Table */}
      <div className="rounded-md border">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Adjustment #</TableHead>
              <TableHead>Product</TableHead>
              <TableHead>Type</TableHead>
              <TableHead>Quantity</TableHead>
              <TableHead>Reason</TableHead>
              <TableHead>Created By</TableHead>
              <TableHead>Date</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {filteredAdjustments.length === 0 ? (
              <TableRow>
                <TableCell colSpan={7} className="text-center py-8 text-muted-foreground">
                  No adjustments found
                </TableCell>
              </TableRow>
            ) : (
              filteredAdjustments.map((adjustment) => (
                <TableRow key={adjustment.id}>
                  <TableCell className="font-medium">{adjustment.adjustmentNumber}</TableCell>
                  <TableCell>{adjustment.productName}</TableCell>
                  <TableCell>
                    <Badge 
                      variant={adjustment.type === 'increase' ? 'default' : 'destructive'}
                      className="flex items-center gap-1 w-fit"
                    >
                      {adjustment.type === 'increase' ? (
                        <TrendingUp className="h-3 w-3" />
                      ) : (
                        <TrendingDown className="h-3 w-3" />
                      )}
                      {adjustment.type}
                    </Badge>
                  </TableCell>
                  <TableCell className="font-medium">
                    <span className={adjustment.type === 'increase' ? 'text-green-500' : 'text-red-500'}>
                      {adjustment.type === 'increase' ? '+' : '-'}{adjustment.quantity}
                    </span>
                  </TableCell>
                  <TableCell>
                    <Badge variant="outline">
                      {getReasonLabel(adjustment.reason)}
                    </Badge>
                  </TableCell>
                  <TableCell>{adjustment.createdBy}</TableCell>
                  <TableCell>
                    {new Date(adjustment.createdAt).toLocaleDateString()}
                  </TableCell>
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>
      </div>

      {/* Notes Section */}
      {filteredAdjustments.some(a => a.notes) && (
        <div className="space-y-2">
          <h4 className="text-sm font-medium">Recent Notes</h4>
          {filteredAdjustments
            .filter(a => a.notes)
            .slice(0, 3)
            .map((adjustment) => (
              <Card key={adjustment.id} className="p-3">
                <div className="flex items-start justify-between">
                  <div>
                    <p className="text-sm font-medium">{adjustment.adjustmentNumber} - {adjustment.productName}</p>
                    <p className="text-sm text-muted-foreground mt-1">{adjustment.notes}</p>
                  </div>
                  <Badge variant="outline" className="text-xs">
                    {new Date(adjustment.createdAt).toLocaleDateString()}
                  </Badge>
                </div>
              </Card>
            ))}
        </div>
      )}
    </div>
  );
}
