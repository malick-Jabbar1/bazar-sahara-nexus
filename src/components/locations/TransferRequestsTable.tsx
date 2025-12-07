import { useState, useEffect } from "react";
import { StockTransfer } from "@/types";
import { transferStorage, locationStorage } from "@/lib/locationStorage";
import { useRealtimeSync } from "@/hooks/useRealtimeSync";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Search, ArrowRight, Check, X, Package, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { format } from "date-fns";
import { sendWebSocketMessage } from "@/lib/websocket";
import { supabase } from "@/integrations/supabase/client";

interface TransferRequestsTableProps {
  showAll?: boolean;
}

export function TransferRequestsTable({ showAll = false }: TransferRequestsTableProps) {
  const [transfers, setTransfers] = useState<StockTransfer[]>([]);
  const [searchTerm, setSearchTerm] = useState("");
  const [processingId, setProcessingId] = useState<string | null>(null);

  const loadTransfers = () => {
    const allTransfers = transferStorage.getAll();
    setTransfers(showAll ? allTransfers : allTransfers.filter(t => t.status === 'pending'));
  };

  useRealtimeSync("transfers", loadTransfers);

  useEffect(() => {
    loadTransfers();
  }, [showAll]);

  const filteredTransfers = transfers.filter(transfer =>
    transfer.transferNumber.toLowerCase().includes(searchTerm.toLowerCase()) ||
    transfer.productName.toLowerCase().includes(searchTerm.toLowerCase()) ||
    transfer.fromLocationName.toLowerCase().includes(searchTerm.toLowerCase()) ||
    transfer.toLocationName.toLowerCase().includes(searchTerm.toLowerCase())
  );

  const sendNotification = async (transfer: StockTransfer, status: "approved" | "rejected") => {
    try {
      // Get notification details from both locations
      const fromLocation = locationStorage.getById(transfer.fromLocationId);
      const toLocation = locationStorage.getById(transfer.toLocationId);
      
      const emailRecipients: { email: string; preference: string }[] = [];
      const phoneRecipients: { phone: string; preference: string }[] = [];
      
      // Check from location preferences
      const fromPref = fromLocation?.notificationPreference || "both";
      if (fromLocation?.notificationEmail && (fromPref === "email" || fromPref === "both")) {
        emailRecipients.push({ email: fromLocation.notificationEmail, preference: fromPref });
      }
      if (fromLocation?.notificationPhone && (fromPref === "sms" || fromPref === "both")) {
        phoneRecipients.push({ phone: fromLocation.notificationPhone, preference: fromPref });
      }
      
      // Check to location preferences
      const toPref = toLocation?.notificationPreference || "both";
      if (toLocation?.notificationEmail && (toPref === "email" || toPref === "both") && 
          toLocation.notificationEmail !== fromLocation?.notificationEmail) {
        emailRecipients.push({ email: toLocation.notificationEmail, preference: toPref });
      }
      if (toLocation?.notificationPhone && (toPref === "sms" || toPref === "both") && 
          toLocation.notificationPhone !== fromLocation?.notificationPhone) {
        phoneRecipients.push({ phone: toLocation.notificationPhone, preference: toPref });
      }

      if (emailRecipients.length === 0 && phoneRecipients.length === 0) {
        console.log("No notification contacts configured for locations based on preferences");
        return;
      }

      // Send notification to each email recipient
      for (const { email: recipientEmail } of emailRecipients) {
        const { data, error } = await supabase.functions.invoke("send-transfer-notification", {
          body: {
            transferId: transfer.id,
            transferNumber: transfer.transferNumber,
            productName: transfer.productName,
            quantity: transfer.quantity,
            fromLocation: transfer.fromLocationName,
            toLocation: transfer.toLocationName,
            status,
            processedBy: "Admin",
            recipientEmail,
          },
        });

        if (error) {
          console.error("Email notification error:", error);
        } else {
          console.log("Email notification sent to:", recipientEmail, data);
        }
      }

      // Send SMS notification to each phone recipient
      for (const { phone: recipientPhone } of phoneRecipients) {
        const { data, error } = await supabase.functions.invoke("send-transfer-notification", {
          body: {
            transferId: transfer.id,
            transferNumber: transfer.transferNumber,
            productName: transfer.productName,
            quantity: transfer.quantity,
            fromLocation: transfer.fromLocationName,
            toLocation: transfer.toLocationName,
            status,
            processedBy: "Admin",
            recipientPhone,
          },
        });

        if (error) {
          console.error("SMS notification error:", error);
        } else {
          console.log("SMS notification sent to:", recipientPhone, data);
        }
      }
    } catch (err) {
      console.error("Failed to send notification:", err);
    }
  };

  const handleApprove = async (transfer: StockTransfer) => {
    setProcessingId(transfer.id);
    const result = transferStorage.approve(transfer.id, "Admin");
    if (result) {
      sendWebSocketMessage({
        type: "DASHBOARD_REFRESH",
        data: { entity: "transfers" },
        timestamp: new Date().toISOString(),
      });
      
      // Send notification asynchronously
      sendNotification(transfer, "approved");
      
      toast.success(`Transfer ${transfer.transferNumber} approved`);
      loadTransfers();
    } else {
      toast.error("Failed to approve transfer");
    }
    setProcessingId(null);
  };

  const handleReject = async (transfer: StockTransfer) => {
    setProcessingId(transfer.id);
    const result = transferStorage.reject(transfer.id, "Admin");
    if (result) {
      sendWebSocketMessage({
        type: "DASHBOARD_REFRESH",
        data: { entity: "transfers" },
        timestamp: new Date().toISOString(),
      });
      
      // Send notification asynchronously
      sendNotification(transfer, "rejected");
      
      toast.success(`Transfer ${transfer.transferNumber} rejected`);
      loadTransfers();
    } else {
      toast.error("Failed to reject transfer");
    }
    setProcessingId(null);
  };

  const getStatusBadge = (status: string) => {
    switch (status) {
      case 'pending':
        return <Badge variant="outline" className="bg-yellow-500/10 text-yellow-500 border-yellow-500/20">Pending</Badge>;
      case 'approved':
        return <Badge variant="outline" className="bg-green-500/10 text-green-500 border-green-500/20">Approved</Badge>;
      case 'rejected':
        return <Badge variant="outline" className="bg-red-500/10 text-red-500 border-red-500/20">Rejected</Badge>;
      default:
        return <Badge variant="secondary">{status}</Badge>;
    }
  };

  return (
    <div className="space-y-4">
      <div className="relative">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
        <Input
          placeholder="Search transfers..."
          value={searchTerm}
          onChange={(e) => setSearchTerm(e.target.value)}
          className="pl-10"
        />
      </div>

      <div className="rounded-md border">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Transfer #</TableHead>
              <TableHead>Product</TableHead>
              <TableHead>From → To</TableHead>
              <TableHead>Quantity</TableHead>
              <TableHead>Status</TableHead>
              <TableHead>Requested</TableHead>
              <TableHead className="text-right">Actions</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {filteredTransfers.length === 0 ? (
              <TableRow>
                <TableCell colSpan={7} className="text-center py-8">
                  <Package className="h-8 w-8 mx-auto text-muted-foreground mb-2" />
                  <p className="text-muted-foreground">No transfer requests found</p>
                </TableCell>
              </TableRow>
            ) : (
              filteredTransfers.map((transfer) => (
                <TableRow key={transfer.id}>
                  <TableCell className="font-mono text-sm">{transfer.transferNumber}</TableCell>
                  <TableCell className="font-medium">{transfer.productName}</TableCell>
                  <TableCell>
                    <div className="flex items-center gap-2 text-sm">
                      <span>{transfer.fromLocationName}</span>
                      <ArrowRight className="h-4 w-4 text-muted-foreground" />
                      <span>{transfer.toLocationName}</span>
                    </div>
                  </TableCell>
                  <TableCell>{transfer.quantity}</TableCell>
                  <TableCell>{getStatusBadge(transfer.status)}</TableCell>
                  <TableCell>{format(new Date(transfer.createdAt), "dd/MM/yyyy HH:mm")}</TableCell>
                  <TableCell className="text-right">
                    {transfer.status === 'pending' && (
                      <div className="flex justify-end gap-2">
                        <Button
                          variant="ghost"
                          size="icon"
                          className="text-green-500 hover:text-green-600 hover:bg-green-500/10"
                          onClick={() => handleApprove(transfer)}
                          disabled={processingId === transfer.id}
                        >
                          {processingId === transfer.id ? (
                            <Loader2 className="h-4 w-4 animate-spin" />
                          ) : (
                            <Check className="h-4 w-4" />
                          )}
                        </Button>
                        <Button
                          variant="ghost"
                          size="icon"
                          className="text-red-500 hover:text-red-600 hover:bg-red-500/10"
                          onClick={() => handleReject(transfer)}
                          disabled={processingId === transfer.id}
                        >
                          {processingId === transfer.id ? (
                            <Loader2 className="h-4 w-4 animate-spin" />
                          ) : (
                            <X className="h-4 w-4" />
                          )}
                        </Button>
                      </div>
                    )}
                    {transfer.status !== 'pending' && transfer.processedBy && (
                      <span className="text-xs text-muted-foreground">
                        By {transfer.processedBy}
                      </span>
                    )}
                  </TableCell>
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>
      </div>
    </div>
  );
}
