import { useState } from "react";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Return } from "@/types";
import { Eye, Search, CheckCircle, XCircle, Printer } from "lucide-react";
import { PrintReturnButton } from "@/components/print/PrintReturn";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Card } from "@/components/ui/card";
import { returnStorage } from "@/lib/storage";
import { syncManager } from "@/lib/syncManager";
import { useToast } from "@/hooks/use-toast";

interface ReturnsTableProps {
  returns: Return[];
  onReturnUpdated: () => void;
}

export const ReturnsTable = ({ returns, onReturnUpdated }: ReturnsTableProps) => {
  const { toast } = useToast();
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedReturn, setSelectedReturn] = useState<Return | null>(null);
  const [detailsOpen, setDetailsOpen] = useState(false);

  const filteredReturns = returns.filter(ret =>
    ret.returnNumber.toLowerCase().includes(searchQuery.toLowerCase()) ||
    ret.orderNumber.toLowerCase().includes(searchQuery.toLowerCase()) ||
    ret.customerName.toLowerCase().includes(searchQuery.toLowerCase()) ||
    ret.reason.toLowerCase().includes(searchQuery.toLowerCase())
  );

  const handleViewDetails = (returnItem: Return) => {
    setSelectedReturn(returnItem);
    setDetailsOpen(true);
  };

  const handleStatusChange = (returnId: string, newStatus: 'approved' | 'rejected') => {
    const updated = returnStorage.update(returnId, { status: newStatus });
    
    if (updated) {
      syncManager.syncSales();
      toast({
        title: "Status Updated",
        description: `Return has been ${newStatus}`,
      });
      onReturnUpdated();
      setDetailsOpen(false);
    }
  };

  const getStatusVariant = (status: string) => {
    switch (status) {
      case 'pending':
        return 'secondary';
      case 'approved':
        return 'default';
      case 'rejected':
        return 'destructive';
      default:
        return 'outline';
    }
  };

  const getRefundMethodLabel = (method: string) => {
    switch (method) {
      case 'cash':
        return 'Cash';
      case 'card':
        return 'Card Refund';
      case 'bank':
        return 'Bank Transfer';
      case 'store_credit':
        return 'Store Credit';
      default:
        return method;
    }
  };

  return (
    <>
      <div className="space-y-4">
        {/* Search */}
        <div className="relative">
          <Search className="absolute left-3 top-3 h-4 w-4 text-muted-foreground" />
          <Input
            placeholder="Search returns..."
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
                <TableHead>Return #</TableHead>
                <TableHead>Order #</TableHead>
                <TableHead>Customer</TableHead>
                <TableHead>Items</TableHead>
                <TableHead>Refund Amount</TableHead>
                <TableHead>Method</TableHead>
                <TableHead>Status</TableHead>
                <TableHead>Date</TableHead>
                <TableHead className="text-right">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {filteredReturns.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={9} className="text-center py-8 text-muted-foreground">
                    No returns found
                  </TableCell>
                </TableRow>
              ) : (
                filteredReturns.map((returnItem) => (
                  <TableRow key={returnItem.id}>
                    <TableCell className="font-medium">{returnItem.returnNumber}</TableCell>
                    <TableCell>{returnItem.orderNumber}</TableCell>
                    <TableCell>{returnItem.customerName}</TableCell>
                    <TableCell>{returnItem.items.length}</TableCell>
                    <TableCell className="font-medium">
                      PKR {returnItem.refundAmount.toFixed(2)}
                    </TableCell>
                    <TableCell>
                      <Badge variant="outline">
                        {getRefundMethodLabel(returnItem.refundMethod)}
                      </Badge>
                    </TableCell>
                    <TableCell>
                      <Badge variant={getStatusVariant(returnItem.status)}>
                        {returnItem.status}
                      </Badge>
                    </TableCell>
                    <TableCell>
                      {new Date(returnItem.createdAt).toLocaleDateString()}
                    </TableCell>
                    <TableCell className="text-right">
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => handleViewDetails(returnItem)}
                      >
                        <Eye className="h-4 w-4" />
                      </Button>
                    </TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        </div>
      </div>

      {/* Details Dialog */}
      <Dialog open={detailsOpen} onOpenChange={setDetailsOpen}>
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle>Return Details</DialogTitle>
            <DialogDescription>
              View and manage return information
            </DialogDescription>
          </DialogHeader>

          {selectedReturn && (
            <div className="space-y-4">
              {/* Header Info */}
              <div className="grid grid-cols-2 gap-4">
                <Card className="p-3">
                  <p className="text-sm text-muted-foreground">Return Number</p>
                  <p className="font-medium">{selectedReturn.returnNumber}</p>
                </Card>
                <Card className="p-3">
                  <p className="text-sm text-muted-foreground">Order Number</p>
                  <p className="font-medium">{selectedReturn.orderNumber}</p>
                </Card>
                <Card className="p-3">
                  <p className="text-sm text-muted-foreground">Customer</p>
                  <p className="font-medium">{selectedReturn.customerName}</p>
                </Card>
                <Card className="p-3">
                  <p className="text-sm text-muted-foreground">Date</p>
                  <p className="font-medium">
                    {new Date(selectedReturn.createdAt).toLocaleString()}
                  </p>
                </Card>
              </div>

              {/* Items */}
              <div>
                <h4 className="font-medium mb-2">Returned Items</h4>
                <div className="space-y-2">
                  {selectedReturn.items.map((item, index) => (
                    <Card key={index} className="p-3">
                      <div className="flex justify-between">
                        <div>
                          <p className="font-medium">{item.productName}</p>
                          <p className="text-sm text-muted-foreground">
                            Quantity: {item.quantity} × PKR {item.price.toFixed(2)}
                          </p>
                        </div>
                        <p className="font-medium">PKR {item.total.toFixed(2)}</p>
                      </div>
                    </Card>
                  ))}
                </div>
              </div>

              {/* Refund Info */}
              <Card className="p-4 bg-primary/5 border-primary/20">
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <p className="text-sm text-muted-foreground">Refund Amount</p>
                    <p className="text-2xl font-bold text-primary">
                      PKR {selectedReturn.refundAmount.toFixed(2)}
                    </p>
                  </div>
                  <div>
                    <p className="text-sm text-muted-foreground">Refund Method</p>
                    <p className="font-medium">
                      {getRefundMethodLabel(selectedReturn.refundMethod)}
                    </p>
                  </div>
                </div>
              </Card>

              {/* Reason & Notes */}
              <div className="space-y-2">
                <div>
                  <p className="text-sm font-medium mb-1">Reason</p>
                  <Card className="p-3">
                    <p className="text-sm">{selectedReturn.reason}</p>
                  </Card>
                </div>
                {selectedReturn.notes && (
                  <div>
                    <p className="text-sm font-medium mb-1">Additional Notes</p>
                    <Card className="p-3">
                      <p className="text-sm">{selectedReturn.notes}</p>
                    </Card>
                  </div>
                )}
              </div>

              {/* Status & Actions */}
              <div className="flex items-center justify-between pt-4 border-t">
                <div className="flex items-center gap-3">
                  <PrintReturnButton returnItem={selectedReturn} />
                  <div>
                    <p className="text-sm text-muted-foreground">Status</p>
                    <Badge variant={getStatusVariant(selectedReturn.status)} className="mt-1">
                      {selectedReturn.status}
                    </Badge>
                  </div>
                </div>
                {selectedReturn.status === 'pending' && (
                  <div className="flex gap-2">
                    <Button
                      variant="destructive"
                      size="sm"
                      onClick={() => handleStatusChange(selectedReturn.id, 'rejected')}
                    >
                      <XCircle className="h-4 w-4 mr-1" />
                      Reject
                    </Button>
                    <Button
                      size="sm"
                      onClick={() => handleStatusChange(selectedReturn.id, 'approved')}
                    >
                      <CheckCircle className="h-4 w-4 mr-1" />
                      Approve
                    </Button>
                  </div>
                )}
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </>
  );
};
