import { useState } from "react";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { RedemptionRequest } from "@/types";
import { format } from "date-fns";
import { Check, X } from "lucide-react";
import { redemptionStorage } from "@/lib/redemptionStorage";
import { settingsStorage } from "@/lib/storage";
import { toast } from "sonner";

interface RedemptionRequestsTableProps {
  requests: RedemptionRequest[];
  onUpdate: () => void;
}

export function RedemptionRequestsTable({ requests, onUpdate }: RedemptionRequestsTableProps) {
  const settings = settingsStorage.get();
  
  const formatCurrency = (amount: number) => {
    return new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency: settings.currency || 'PKR',
    }).format(amount);
  };

  const handleApprove = (requestId: string) => {
    const success = redemptionStorage.approve(requestId, 'Staff');
    if (success) {
      toast.success("Request approved! Points deducted from customer.");
      onUpdate();
    } else {
      toast.error("Failed to approve request");
    }
  };

  const handleReject = (requestId: string) => {
    const success = redemptionStorage.reject(requestId, 'Staff', 'Request declined');
    if (success) {
      toast.success("Request rejected");
      onUpdate();
    } else {
      toast.error("Failed to reject request");
    }
  };

  const getStatusBadge = (status: RedemptionRequest['status']) => {
    switch (status) {
      case 'pending':
        return <Badge variant="outline" className="text-yellow-500 border-yellow-500">Pending</Badge>;
      case 'approved':
        return <Badge className="bg-green-600">Approved</Badge>;
      case 'rejected':
        return <Badge variant="destructive">Rejected</Badge>;
    }
  };

  return (
    <div className="overflow-x-auto">
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>Date</TableHead>
            <TableHead>Customer</TableHead>
            <TableHead>Points</TableHead>
            <TableHead>Value</TableHead>
            <TableHead>Status</TableHead>
            <TableHead>Actions</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {requests.length === 0 ? (
            <TableRow>
              <TableCell colSpan={6} className="text-center text-muted-foreground">
                No redemption requests
              </TableCell>
            </TableRow>
          ) : (
            requests
              .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
              .map((request) => (
                <TableRow key={request.id}>
                  <TableCell>
                    {format(new Date(request.createdAt), 'MMM dd, yyyy HH:mm')}
                  </TableCell>
                  <TableCell className="font-medium">{request.customerName}</TableCell>
                  <TableCell>{request.pointsToRedeem}</TableCell>
                  <TableCell>{formatCurrency(request.currencyValue)}</TableCell>
                  <TableCell>{getStatusBadge(request.status)}</TableCell>
                  <TableCell>
                    {request.status === 'pending' && (
                      <div className="flex gap-2">
                        <Button
                          size="sm"
                          variant="outline"
                          className="h-8 w-8 p-0 text-green-600 hover:text-green-700 hover:bg-green-50"
                          onClick={() => handleApprove(request.id)}
                        >
                          <Check className="h-4 w-4" />
                        </Button>
                        <Button
                          size="sm"
                          variant="outline"
                          className="h-8 w-8 p-0 text-red-600 hover:text-red-700 hover:bg-red-50"
                          onClick={() => handleReject(request.id)}
                        >
                          <X className="h-4 w-4" />
                        </Button>
                      </div>
                    )}
                    {request.status !== 'pending' && request.processedAt && (
                      <span className="text-xs text-muted-foreground">
                        {format(new Date(request.processedAt), 'MMM dd')}
                      </span>
                    )}
                  </TableCell>
                </TableRow>
              ))
          )}
        </TableBody>
      </Table>
    </div>
  );
}
