import { ShareActions } from "@/components/sharing/ShareActions";
import { purchaseShareText } from "@/lib/documentSharing";
import { getStoreBrand } from "@/lib/storeBrand";
import { Link } from "react-router-dom";
import { receivePurchase } from "@/lib/purchaseReceipt";
import { useSupplierLedger } from "@/hooks/useSupplierLedger";
import { supplierAccount } from "@/lib/supplierPayables";
import { useAuth } from "@/hooks/useAuth";
import { useState } from "react";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { PurchaseOrder } from "@/types";
import { Search, Eye, CheckCircle, Truck, Printer } from "lucide-react";
import { PrintPurchaseOrderButton } from "@/components/print/PrintPurchaseOrder";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Card } from "@/components/ui/card";
import { purchaseOrderStorage, productStorage, supplierStorage, settingsStorage } from "@/lib/storage";
import { syncManager } from "@/lib/syncManager";
import { useToast } from "@/hooks/use-toast";

interface PurchaseOrdersTableProps {
  purchaseOrders: PurchaseOrder[];
  onPurchaseOrderUpdated: () => void;
}

export const PurchaseOrdersTable = ({ purchaseOrders, onPurchaseOrderUpdated }: PurchaseOrdersTableProps) => {
  const { toast } = useToast();
  const { user, role } = useAuth();
  const ledger = useSupplierLedger();
  const [billReference, setBillReference] = useState("");
  const [dueDate, setDueDate] = useState("");
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedPO, setSelectedPO] = useState<PurchaseOrder | null>(null);
  const [detailsOpen, setDetailsOpen] = useState(false);

  const filteredPOs = purchaseOrders.filter(po =>
    po.poNumber.toLowerCase().includes(searchQuery.toLowerCase()) ||
    po.supplierName.toLowerCase().includes(searchQuery.toLowerCase()) ||
    po.status.toLowerCase().includes(searchQuery.toLowerCase())
  );

  const handleViewDetails = (po: PurchaseOrder) => {
    setBillReference(po.poNumber); setDueDate("");
    setSelectedPO(po);
    setDetailsOpen(true);
  };

  const handleReceive = (poId: string) => {
    const po = purchaseOrderStorage.getById(poId);
    if (!po) return;

    try { receivePurchase(poId, billReference || po.poNumber, dueDate || undefined, user?.id); }
    catch (e) { toast({ title: "Receipt not saved", description: e instanceof Error ? e.message : "Please try again.", variant: "destructive" }); return; }
    syncManager.syncSupplierLedger();

    syncManager.syncPurchaseOrders();
    syncManager.syncProducts();

    toast({
      title: "Success",
      description: "Purchase order received and inventory updated",
    });

    onPurchaseOrderUpdated();
    setDetailsOpen(false);
  };

  const getStatusVariant = (status: string) => {
    switch (status) {
      case 'draft':
        return 'secondary';
      case 'sent':
        return 'outline';
      case 'confirmed':
        return 'default';
      case 'received':
        return 'default';
      case 'cancelled':
        return 'destructive';
      default:
        return 'outline';
    }
  };

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'received':
        return 'text-green-500';
      case 'confirmed':
        return 'text-blue-500';
      case 'sent':
        return 'text-yellow-500';
      case 'cancelled':
        return 'text-red-500';
      default:
        return '';
    }
  };

  return (
    <>
      <div className="space-y-4">
        {/* Search */}
        <div className="relative">
          <Search className="absolute left-3 top-3 h-4 w-4 text-muted-foreground" />
          <Input
            placeholder="Search purchase orders..."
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
                <TableHead>PO Number</TableHead>
                <TableHead>Supplier</TableHead>
                <TableHead>Items</TableHead>
                <TableHead>Total</TableHead>
                <TableHead>Status</TableHead>
                <TableHead>Payment</TableHead>
                <TableHead>Expected Date</TableHead>
                <TableHead>Created</TableHead>
                <TableHead className="text-right">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {filteredPOs.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={9} className="text-center py-8 text-muted-foreground">
                    No purchase orders found
                  </TableCell>
                </TableRow>
              ) : (
                filteredPOs.map((po) => (
                  <TableRow key={po.id}>
                    <TableCell className="font-medium">{po.poNumber}</TableCell>
                    <TableCell>{po.supplierName}</TableCell>
                    <TableCell>{po.items.length}</TableCell>
                    <TableCell className="font-medium">
                      PKR {po.total.toFixed(2)}
                    </TableCell>
                    <TableCell>
                      <Badge variant={getStatusVariant(po.status)} className={getStatusColor(po.status)}>
                        {po.status}
                      </Badge>
                    </TableCell>
                    <TableCell>{(() => { const bill = supplierAccount(ledger.data ?? [], po.supplierId).bills.find(b => b.sourcePoId === po.id); return <div>{bill ? <Badge variant={bill.due === 0 ? "default" : "secondary"}>{bill.status} · {bill.currency} {bill.due.toFixed(2)} due</Badge> : po.status === "received" ? "Not recorded" : "Not yet billed"}{(role === "admin" || role === "manager") && <Link className="block text-primary underline text-xs" to={`/supplier-payable?supplier=${encodeURIComponent(po.supplierId)}`}>Supplier ledger</Link>}</div>; })()}</TableCell>
                    <TableCell>
                      {po.expectedDate ? new Date(po.expectedDate).toLocaleDateString() : 'N/A'}
                    </TableCell>
                    <TableCell>
                      {new Date(po.createdAt).toLocaleDateString()}
                    </TableCell>
                    <TableCell className="text-right">
                      <ShareActions title={`purchase ${po.poNumber}`} text={purchaseShareText(po, getStoreBrand().name, supplierStorage.getAll().find(s => s.id === po.supplierId)?.currency ?? settingsStorage.get().currency, productStorage.getAll())} phone={supplierStorage.getAll().find(s => s.id === po.supplierId)?.phone} currency={supplierStorage.getAll().find(s => s.id === po.supplierId)?.currency ?? settingsStorage.get().currency}/>
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => handleViewDetails(po)}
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
        <DialogContent className="max-w-3xl">
          <DialogHeader>
            <DialogTitle>Purchase Order Details</DialogTitle>
            <DialogDescription>
              View and manage purchase order information
            </DialogDescription>
          </DialogHeader>

          {selectedPO && (
            <div className="space-y-4">
              {/* Header Info */}
              <div className="grid grid-cols-2 gap-4">
                <Card className="p-3">
                  <p className="text-sm text-muted-foreground">PO Number</p>
                  <p className="font-medium">{selectedPO.poNumber}</p>
                </Card>
                <Card className="p-3">
                  <p className="text-sm text-muted-foreground">Supplier</p>
                  <p className="font-medium">{selectedPO.supplierName}</p>
                </Card>
                <Card className="p-3">
                  <p className="text-sm text-muted-foreground">Status</p>
                  <Badge variant={getStatusVariant(selectedPO.status)}>
                    {selectedPO.status}
                  </Badge>
                </Card>
                <Card className="p-3">
                  <p className="text-sm text-muted-foreground">Expected Date</p>
                  <p className="font-medium">
                    {selectedPO.expectedDate 
                      ? new Date(selectedPO.expectedDate).toLocaleDateString()
                      : 'Not specified'}
                  </p>
                </Card>
              </div>

              {/* Items */}
              <div>
                <h4 className="font-medium mb-2">Order Items</h4>
                <div className="space-y-2">
                  {selectedPO.items.map((item, index) => (
                    <Card key={index} className="p-3">
                      <div className="flex justify-between">
                        <div>
                          <p className="font-medium">{item.productName}</p>
                          <p className="text-sm text-muted-foreground">
                            Quantity: {item.quantity} × PKR {item.cost.toFixed(2)}
                          </p>
                        </div>
                        <p className="font-medium">PKR {item.total.toFixed(2)}</p>
                      </div>
                    </Card>
                  ))}
                </div>
              </div>

              {/* Totals */}
              <Card className="p-4 bg-primary/5 border-primary/20">
                <div className="space-y-2">
                  <div className="flex justify-between text-sm">
                    <span className="text-muted-foreground">Subtotal:</span>
                    <span>PKR {selectedPO.subtotal.toFixed(2)}</span>
                  </div>
                  <div className="flex justify-between text-sm">
                    <span className="text-muted-foreground">Tax:</span>
                    <span>PKR {selectedPO.tax.toFixed(2)}</span>
                  </div>
                  <div className="flex justify-between font-bold text-lg pt-2 border-t">
                    <span>Total:</span>
                    <span className="text-primary">PKR {selectedPO.total.toFixed(2)}</span>
                  </div>
                </div>
              </Card>

              {/* Notes */}
              {selectedPO.notes && (
                <div>
                  <p className="text-sm font-medium mb-1">Notes</p>
                  <Card className="p-3">
                    <p className="text-sm">{selectedPO.notes}</p>
                  </Card>
                </div>
              )}

              {(selectedPO.status === 'confirmed' || selectedPO.status === 'sent') && <div className="grid gap-3 sm:grid-cols-2"><label>Supplier bill reference<Input aria-label="Supplier bill reference" value={billReference} onChange={e => setBillReference(e.target.value)} /></label><label>Payment due date<Input aria-label="Payment due date" type="date" value={dueDate} onChange={e => setDueDate(e.target.value)} /></label><p className="text-xs text-muted-foreground sm:col-span-2">Receiving adds stock once and posts the supplier bill. Record any payment in Supplier Payable.</p></div>}
              {/* Actions */}
              <div className="flex items-center justify-between pt-4 border-t">
                <PrintPurchaseOrderButton po={selectedPO} />
                {(selectedPO.status === 'confirmed' || selectedPO.status === 'sent') && (
                  <Button onClick={() => handleReceive(selectedPO.id)}>
                    <CheckCircle className="h-4 w-4 mr-2" />
                    Mark as Received
                  </Button>
                )}
              </div>

              {selectedPO.receivedDate && (
                <Card className="p-3 bg-green-500/10 border-green-500/20">
                  <div className="flex items-center gap-2">
                    <Truck className="h-4 w-4 text-green-500" />
                    <p className="text-sm">
                      Received on {new Date(selectedPO.receivedDate).toLocaleDateString()}
                    </p>
                  </div>
                </Card>
              )}
            </div>
          )}
        </DialogContent>
      </Dialog>
    </>
  );
}
