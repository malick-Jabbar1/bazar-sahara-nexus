import { useState, useEffect } from "react";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { useToast } from "@/hooks/use-toast";
import { orderStorage, returnStorage, productStorage } from "@/lib/storage";
import { syncManager } from "@/lib/syncManager";
import { Order, ReturnItem } from "@/types";
import { Search, Minus, Plus, X } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";

interface CreateReturnFormProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onReturnCreated: () => void;
}

export const CreateReturnForm = ({ open, onOpenChange, onReturnCreated }: CreateReturnFormProps) => {
  const { toast } = useToast();
  const [orders, setOrders] = useState<Order[]>([]);
  const [selectedOrder, setSelectedOrder] = useState<Order | null>(null);
  const [searchQuery, setSearchQuery] = useState("");
  const [returnItems, setReturnItems] = useState<ReturnItem[]>([]);
  const [reason, setReason] = useState("");
  const [refundMethod, setRefundMethod] = useState<'cash' | 'card' | 'bank' | 'store_credit'>('cash');
  const [notes, setNotes] = useState("");

  useEffect(() => {
    if (open) {
      // Load recent orders
      const allOrders = orderStorage.getAll();
      const recentOrders = allOrders
        .filter(o => o.status === 'delivered' || o.paymentStatus === 'paid')
        .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
        .slice(0, 50);
      setOrders(recentOrders);
      
      // Reset form
      setSelectedOrder(null);
      setSearchQuery("");
      setReturnItems([]);
      setReason("");
      setRefundMethod('cash');
      setNotes("");
    }
  }, [open]);

  const filteredOrders = orders.filter(order =>
    order.orderNumber.toLowerCase().includes(searchQuery.toLowerCase()) ||
    order.customerName.toLowerCase().includes(searchQuery.toLowerCase())
  );

  const handleSelectOrder = (order: Order) => {
    setSelectedOrder(order);
    // Initialize return items with all order items (quantity 0 by default)
    setReturnItems(order.items.map(item => ({
      productId: item.productId,
      productName: item.productName,
      quantity: 0,
      price: item.price,
      total: 0,
    })));
  };

  const updateReturnQuantity = (index: number, delta: number) => {
    if (!selectedOrder) return;
    
    const newItems = [...returnItems];
    const originalItem = selectedOrder.items[index];
    const newQuantity = Math.max(0, Math.min(originalItem.quantity, newItems[index].quantity + delta));
    
    newItems[index] = {
      ...newItems[index],
      quantity: newQuantity,
      total: newQuantity * newItems[index].price,
    };
    
    setReturnItems(newItems);
  };

  const handleSubmit = async () => {
    if (!selectedOrder) {
      toast({
        title: "Error",
        description: "Please select an order",
        variant: "destructive",
      });
      return;
    }

    const itemsToReturn = returnItems.filter(item => item.quantity > 0);
    
    if (itemsToReturn.length === 0) {
      toast({
        title: "Error",
        description: "Please select at least one item to return",
        variant: "destructive",
      });
      return;
    }

    if (!reason.trim()) {
      toast({
        title: "Error",
        description: "Please provide a reason for the return",
        variant: "destructive",
      });
      return;
    }

    const refundAmount = itemsToReturn.reduce((sum, item) => sum + item.total, 0);

    // Create return record
    const newReturn = returnStorage.add({
      orderId: selectedOrder.id,
      orderNumber: selectedOrder.orderNumber,
      customerId: selectedOrder.customerId,
      customerName: selectedOrder.customerName,
      items: itemsToReturn,
      reason: reason.trim(),
      refundAmount,
      refundMethod,
      status: 'pending',
      notes: notes.trim(),
    });

    // Update product stock (return items to inventory)
    itemsToReturn.forEach(item => {
      productStorage.updateStock(item.productId, item.quantity);
    });

    // Sync data
    syncManager.syncSales();

    toast({
      title: "Return Created",
      description: `Return ${newReturn.returnNumber} has been created successfully`,
    });

    onReturnCreated();
    onOpenChange(false);
  };

  const totalRefund = returnItems.reduce((sum, item) => sum + item.total, 0);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-4xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Process Return</DialogTitle>
          <DialogDescription>
            Select an order and items to process a return
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4">
          {/* Order Selection */}
          {!selectedOrder ? (
            <div className="space-y-3">
              <Label>Search Order</Label>
              <div className="relative">
                <Search className="absolute left-3 top-3 h-4 w-4 text-muted-foreground" />
                <Input
                  placeholder="Search by order number or customer name..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="pl-9"
                />
              </div>

              <div className="max-h-64 overflow-y-auto space-y-2 border rounded-lg p-2">
                {filteredOrders.length === 0 ? (
                  <p className="text-sm text-muted-foreground text-center py-8">
                    No completed orders found
                  </p>
                ) : (
                  filteredOrders.map(order => (
                    <Card
                      key={order.id}
                      className="p-3 cursor-pointer hover:bg-accent transition-colors"
                      onClick={() => handleSelectOrder(order)}
                    >
                      <div className="flex justify-between items-start">
                        <div>
                          <p className="font-medium">{order.orderNumber}</p>
                          <p className="text-sm text-muted-foreground">{order.customerName}</p>
                          <p className="text-xs text-muted-foreground">
                            {new Date(order.createdAt).toLocaleDateString()}
                          </p>
                        </div>
                        <div className="text-right">
                          <p className="font-medium">PKR {order.total.toFixed(2)}</p>
                          <Badge variant="outline">{order.items.length} items</Badge>
                        </div>
                      </div>
                    </Card>
                  ))
                )}
              </div>
            </div>
          ) : (
            <>
              {/* Selected Order Info */}
              <Card className="p-4 bg-muted/50">
                <div className="flex justify-between items-start">
                  <div>
                    <p className="font-medium">Order: {selectedOrder.orderNumber}</p>
                    <p className="text-sm text-muted-foreground">{selectedOrder.customerName}</p>
                    <p className="text-xs text-muted-foreground">
                      {new Date(selectedOrder.createdAt).toLocaleDateString()}
                    </p>
                  </div>
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => setSelectedOrder(null)}
                  >
                    <X className="h-4 w-4" />
                  </Button>
                </div>
              </Card>

              {/* Return Items */}
              <div className="space-y-2">
                <Label>Select Items to Return</Label>
                <div className="space-y-2 max-h-64 overflow-y-auto border rounded-lg p-2">
                  {returnItems.map((item, index) => (
                    <Card key={index} className="p-3">
                      <div className="flex justify-between items-center gap-4">
                        <div className="flex-1">
                          <p className="font-medium text-sm">{item.productName}</p>
                          <p className="text-xs text-muted-foreground">
                            PKR {item.price.toFixed(2)} × {item.quantity} = PKR {item.total.toFixed(2)}
                          </p>
                          <p className="text-xs text-muted-foreground">
                            Available: {selectedOrder.items[index].quantity}
                          </p>
                        </div>
                        <div className="flex items-center gap-2">
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() => updateReturnQuantity(index, -1)}
                            disabled={item.quantity === 0}
                          >
                            <Minus className="h-3 w-3" />
                          </Button>
                          <span className="w-8 text-center font-medium">{item.quantity}</span>
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() => updateReturnQuantity(index, 1)}
                            disabled={item.quantity >= selectedOrder.items[index].quantity}
                          >
                            <Plus className="h-3 w-3" />
                          </Button>
                        </div>
                      </div>
                    </Card>
                  ))}
                </div>
              </div>

              {/* Return Details */}
              <div className="space-y-3">
                <div>
                  <Label htmlFor="reason">Reason for Return *</Label>
                  <Input
                    id="reason"
                    placeholder="e.g., Defective product, Wrong item, Changed mind..."
                    value={reason}
                    onChange={(e) => setReason(e.target.value)}
                  />
                </div>

                <div>
                  <Label htmlFor="refundMethod">Refund Method</Label>
                  <Select value={refundMethod} onValueChange={(value: any) => setRefundMethod(value)}>
                    <SelectTrigger id="refundMethod">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="cash">Cash</SelectItem>
                      <SelectItem value="card">Card Refund</SelectItem>
                      <SelectItem value="bank">Bank Transfer</SelectItem>
                      <SelectItem value="store_credit">Store Credit</SelectItem>
                    </SelectContent>
                  </Select>
                </div>

                <div>
                  <Label htmlFor="notes">Additional Notes</Label>
                  <Textarea
                    id="notes"
                    placeholder="Any additional information..."
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                    rows={3}
                  />
                </div>
              </div>

              {/* Refund Summary */}
              <Card className="p-4 bg-primary/5 border-primary/20">
                <div className="flex justify-between items-center">
                  <span className="font-medium">Total Refund Amount:</span>
                  <span className="text-2xl font-bold text-primary">
                    PKR {totalRefund.toFixed(2)}
                  </span>
                </div>
              </Card>
            </>
          )}
        </div>

        {/* Actions */}
        <div className="flex justify-end gap-2">
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          {selectedOrder && (
            <Button onClick={handleSubmit} disabled={totalRefund === 0 || !reason.trim()}>
              Process Return
            </Button>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
};
