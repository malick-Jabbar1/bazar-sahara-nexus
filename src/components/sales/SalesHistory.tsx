import { SaleShareActions } from "./SaleShareActions";
import { Link } from "react-router-dom";
import { customerKey, orderDue, orderPaid, paymentMethodLabel } from "@/lib/receivables";
import { useState, useEffect } from "react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { Separator } from "@/components/ui/separator";
import { orderStorage, settingsStorage } from "@/lib/storage";
import { Order } from "@/types";
import { Search, Receipt, Printer, Download, Filter, Eye, DollarSign, ShoppingBag, TrendingUp, Calendar, User } from "lucide-react";
import { format, isToday, isThisWeek, isThisMonth, startOfDay, endOfDay } from "date-fns";
import { PrintReceipt } from "./PrintReceipt";
import { exportOrders } from "@/lib/export";
import { useToast } from "@/hooks/use-toast";
import { SyncStatusBadge } from "@/components/sync/SyncStatusBadge";
import { Trash2 } from "lucide-react";
import { AlertDialog, AlertDialogContent, AlertDialogHeader, AlertDialogTitle, AlertDialogDescription, AlertDialogFooter, AlertDialogCancel } from "@/components/ui/alert-dialog";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { logAuditEvent } from "@/lib/auditLog";
import { realtimeSyncManager } from "@/lib/realtimeSync";

export function SalesHistory() {
  const [orders, setOrders] = useState<Order[]>([]);
  const [searchQuery, setSearchQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState<string>("all");
  const [paidStatusFilter, setPaidStatusFilter] = useState("all");
  const [paymentFilter, setPaymentFilter] = useState<string>("all");
  const [dateFilter, setDateFilter] = useState<string>("all");
  const [filteredOrders, setFilteredOrders] = useState<Order[]>([]);
  const [selectedOrder, setSelectedOrder] = useState<Order | null>(null);
  const [isPrintDialogOpen, setIsPrintDialogOpen] = useState(false);
  const [isDetailsDialogOpen, setIsDetailsDialogOpen] = useState(false);
  const [orderToDelete, setOrderToDelete] = useState<Order | null>(null);
  const [deleting, setDeleting] = useState(false);
  const { toast } = useToast();
  const settings = settingsStorage.get();

  useEffect(() => {
    loadOrders();
    const off = realtimeSyncManager.onSync(loadOrders);
    return () => { off(); };
  }, []);

  useEffect(() => {
    let filtered = [...orders];

    // Search filter
    if (searchQuery) {
      filtered = filtered.filter(
        (order) =>
          order.orderNumber.toLowerCase().includes(searchQuery.toLowerCase()) ||
          order.customerName?.toLowerCase().includes(searchQuery.toLowerCase()) ||
          order.items.some(item => item.productName.toLowerCase().includes(searchQuery.toLowerCase()))
      );
    }

    // Status filter
    if (statusFilter !== "all") {
      filtered = filtered.filter(order => order.status === statusFilter);
    }

    // Payment filter
    if (paymentFilter !== "all") {
      filtered = filtered.filter(order => order.paymentMethod === paymentFilter);
    }

    if (paidStatusFilter !== "all") filtered = filtered.filter(o => o.paymentStatus === paidStatusFilter);

    // Date filter
    if (dateFilter !== "all") {
      const orderDate = (order: Order) => new Date(order.createdAt);
      
      switch (dateFilter) {
        case "today":
          filtered = filtered.filter(order => isToday(orderDate(order)));
          break;
        case "week":
          filtered = filtered.filter(order => isThisWeek(orderDate(order)));
          break;
        case "month":
          filtered = filtered.filter(order => isThisMonth(orderDate(order)));
          break;
      }
    }

    setFilteredOrders(filtered);
  }, [searchQuery, statusFilter, paymentFilter, paidStatusFilter, dateFilter, orders]);

  const loadOrders = () => {
    const allOrders = orderStorage.getAll();
    const sorted = allOrders.sort(
      (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
    );
    setOrders(sorted);
    setFilteredOrders(sorted);
  };

  const getStatusBadgeVariant = (status: string) => {
    switch (status) {
      case "completed":
      case "confirmed":
      case "delivered":
        return "default";
      case "pending":
      case "processing":
        return "secondary";
      case "cancelled":
        return "destructive";
      default:
        return "outline";
    }
  };

  const getPaymentBadgeVariant = (method: string) => {
    switch (method) {
      case "cash":
        return "default";
      case "card":
        return "secondary";
      case "mobile":
        return "outline";
      default:
        return "default";
    }
  };

  const handlePrintReceipt = (order: Order) => {
    setSelectedOrder(order);
    setIsPrintDialogOpen(true);
  };

  const handleExport = () => {
    const success = exportOrders(filteredOrders);
    if (success) {
      toast({
        title: "Export Successful",
        description: `Exported ${filteredOrders.length} orders to CSV`,
      });
    } else {
      toast({
        title: "Export Failed",
        description: "Unable to export orders data",
        variant: "destructive",
      });
    }
  };

  const handleViewDetails = (order: Order) => {
    setSelectedOrder(order);
    setIsDetailsDialogOpen(true);
  };

  const handleDelete = () => {
    if (!orderToDelete || deleting) return;
    setDeleting(true);
    try {
      if (!orderStorage.delete(orderToDelete.id)) {
        toast({ title: "Sale was not deleted", description: "The record may already be removed or device storage is unavailable.", variant: "destructive" });
        loadOrders();
        return;
      }
      void logAuditEvent("sale_deleted", {
        order_id: orderToDelete.id, order_number: orderToDelete.orderNumber,
        total: orderToDelete.total, items_count: orderToDelete.items.length,
        stock_restored: false, refund_issued: false,
      });
      realtimeSyncManager.syncOrders();
      loadOrders();
      setSelectedOrder(null);
      setIsDetailsDialogOpen(false);
      setIsPrintDialogOpen(false);
      setOrderToDelete(null);
      toast({ title: "Sale deleted from history" });
    } finally { setDeleting(false); }
  };

  const formatCurrency = (amount: number) => {
    return new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency: settings.currency,
    }).format(amount);
  };

  // Calculate quick stats
  const todayOrders = orders.filter(order => isToday(new Date(order.createdAt)));
  const todayRevenue = todayOrders.reduce((sum, order) => sum + order.total, 0);
  const weekRevenue = orders.filter(order => isThisWeek(new Date(order.createdAt)))
    .reduce((sum, order) => sum + order.total, 0);
  const totalOrders = filteredOrders.length;

  return (
    <>
      {/* Quick Stats */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-6">
        <Card>
          <CardContent className="pt-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-muted-foreground">Today's Sales</p>
                <p className="text-2xl font-bold">{formatCurrency(todayRevenue)}</p>
                <p className="text-xs text-muted-foreground mt-1">
                  {todayOrders.length} orders
                </p>
              </div>
              <div className="h-12 w-12 rounded-full bg-primary/10 flex items-center justify-center">
                <DollarSign className="h-6 w-6 text-primary" />
              </div>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="pt-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-muted-foreground">This Week</p>
                <p className="text-2xl font-bold">{formatCurrency(weekRevenue)}</p>
                <p className="text-xs text-muted-foreground mt-1">Weekly revenue</p>
              </div>
              <div className="h-12 w-12 rounded-full bg-primary/10 flex items-center justify-center">
                <TrendingUp className="h-6 w-6 text-primary" />
              </div>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="pt-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-muted-foreground">Total Orders</p>
                <p className="text-2xl font-bold">{totalOrders}</p>
                <p className="text-xs text-muted-foreground mt-1">Filtered results</p>
              </div>
              <div className="h-12 w-12 rounded-full bg-primary/10 flex items-center justify-center">
                <ShoppingBag className="h-6 w-6 text-primary" />
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      <Card className="animate-fade-in">
        <CardHeader>
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
            <div>
              <CardTitle className="flex items-center gap-2">
                <Receipt className="h-5 w-5" />
                Sales History
              </CardTitle>
              <CardDescription>View and manage all sales transactions</CardDescription>
            </div>
            
            <div className="flex flex-wrap items-center gap-2">
              <div className="relative w-full sm:w-64">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                <Input
                  placeholder="Search orders..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="pl-9"
                />
              </div>
              
              <Select value={paidStatusFilter} onValueChange={setPaidStatusFilter}><SelectTrigger className="w-[150px]" aria-label="Payment status filter"><SelectValue /></SelectTrigger><SelectContent><SelectItem value="all">All Payments</SelectItem><SelectItem value="paid">Paid</SelectItem><SelectItem value="partial">Partial</SelectItem><SelectItem value="pending">Pending</SelectItem></SelectContent></Select>
              <Select value={dateFilter} onValueChange={setDateFilter}>
                <SelectTrigger className="w-[140px]">
                  <Calendar className="h-4 w-4 mr-2" />
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Time</SelectItem>
                  <SelectItem value="today">Today</SelectItem>
                  <SelectItem value="week">This Week</SelectItem>
                  <SelectItem value="month">This Month</SelectItem>
                </SelectContent>
              </Select>

              <Select value={statusFilter} onValueChange={setStatusFilter}>
                <SelectTrigger className="w-[140px]">
                  <Filter className="h-4 w-4 mr-2" />
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Status</SelectItem>
                  <SelectItem value="confirmed">Confirmed</SelectItem>
                  <SelectItem value="pending">Pending</SelectItem>
                  <SelectItem value="processing">Processing</SelectItem>
                  <SelectItem value="delivered">Delivered</SelectItem>
                  <SelectItem value="cancelled">Cancelled</SelectItem>
                </SelectContent>
              </Select>

              <Select value={paymentFilter} onValueChange={setPaymentFilter}>
                <SelectTrigger className="w-[140px]">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Payment</SelectItem>
                  <SelectItem value="cash">Cash</SelectItem>
                  <SelectItem value="card">Card</SelectItem>
                  <SelectItem value="bank">Bank</SelectItem>
                  <SelectItem value="mobile">Mobile</SelectItem>
                  <SelectItem value="credit">Credit</SelectItem>
                </SelectContent>
              </Select>

              <Button
                variant="outline"
                size="sm"
                onClick={handleExport}
                disabled={filteredOrders.length === 0}
                className="gap-2"
              >
                <Download className="h-4 w-4" />
                Export
              </Button>
            </div>
          </div>
        </CardHeader>
        <CardContent>
          {filteredOrders.length === 0 ? (
            <div className="text-center py-8 text-muted-foreground">
              {searchQuery || statusFilter !== "all" || paymentFilter !== "all" || dateFilter !== "all"
                ? "No orders found matching your filters."
                : "No sales recorded yet."}
            </div>
          ) : (
            <>
              {/* Desktop Table View */}
              <div className="hidden lg:block rounded-md border">
                <Table className="table-fixed [&_td]:px-2 [&_th]:px-2">
                  <TableHeader>
                    <TableRow>
                      <TableHead className="w-[16%]">Order #</TableHead>
                      <TableHead className="w-[11%]">Date</TableHead>
                      <TableHead className="w-[11%]">Customer</TableHead>
                      <TableHead className="w-[14%]">Items</TableHead>
                      <TableHead className="w-[12%] text-right">Total</TableHead>
                      <TableHead className="w-[11%]">Status</TableHead>
                      <TableHead className="w-[10%]">Payment</TableHead>
                      <TableHead className="w-[15%] text-right">Actions</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {filteredOrders.map((order) => (
                      <TableRow key={order.id}>
                        <TableCell className="font-medium">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="break-all">{order.orderNumber}</span>
                            <SyncStatusBadge recordId={order.id} dataType="orders" />
                          </div>
                        </TableCell>
                        <TableCell>
                          {format(new Date(order.createdAt), "MMM dd, yyyy")}
                        </TableCell>
                        <TableCell className="break-words">{order.customerName || "Walk-in"}</TableCell>
                        <TableCell>
                          <div className="text-sm">
                            {order.items.length} item{order.items.length > 1 ? 's' : ''}
                          </div>
                          <div className="text-xs text-muted-foreground truncate max-w-[200px]">
                            {order.items.map(item => item.productName).join(", ")}
                          </div>
                        </TableCell>
                        <TableCell className="text-right font-semibold">
                          {formatCurrency(order.total)}
                        </TableCell>
                        <TableCell>
                          <Badge variant={getStatusBadgeVariant(order.status)}>
                            {order.status}
                          </Badge>
                        </TableCell>
                        <TableCell>
                          <Badge variant={getPaymentBadgeVariant(order.paymentMethod)}>
                            {paymentMethodLabel(order.paymentChannel ?? order.paymentMethod)}
                          </Badge>
                          <div className="mt-1 text-xs capitalize">{order.paymentStatus}</div>
                          <div className="text-xs">Paid: {formatCurrency(orderPaid(order))}</div>
                          {orderDue(order) > 0 && <div className="text-xs font-semibold text-primary">Due: {formatCurrency(orderDue(order))}</div>}
                        </TableCell>
                        <TableCell className="text-right">
                          <div className="flex flex-wrap items-center justify-end gap-1">
                            <SaleShareActions order={order} />
                            {orderDue(order) > 0 && <Button asChild size="sm" variant="outline"><Link to={`/receivable-amount?customer=${encodeURIComponent(customerKey(order) ?? '')}`}>Receive</Link></Button>}
                            <Button
                              variant="ghost"
                              size="icon"
                              className="h-8 w-8 shrink-0"
                              aria-label={`View sale ${order.orderNumber}`}
                              onClick={() => handleViewDetails(order)}
                            >
                              <Eye className="h-4 w-4" />
                            </Button>
                            <Button
                              variant="ghost"
                              size="icon"
                              className="h-8 w-8 shrink-0"
                              aria-label={`Print sale ${order.orderNumber}`}
                              onClick={() => handlePrintReceipt(order)}
                            >
                              <Printer className="h-4 w-4" />
                            </Button>
                            <Tooltip>
                              <TooltipTrigger asChild>
                                <Button variant="ghost" size="icon" className="h-8 w-8 shrink-0 text-destructive" aria-label={`Delete sale ${order.orderNumber}`} onClick={() => setOrderToDelete(order)}>
                                  <Trash2 className="h-4 w-4" />
                                </Button>
                              </TooltipTrigger>
                              <TooltipContent>Delete sale</TooltipContent>
                            </Tooltip>
                          </div>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>

              {/* Mobile Card View */}
              <div className="lg:hidden space-y-4">
                {filteredOrders.map((order) => (
                  <Card key={order.id} className="shadow-sm">
                    <CardContent className="pt-6">
                      <div className="flex items-start justify-between mb-4">
                        <div>
                          <div className="flex flex-wrap items-center gap-2">
                            <p className="break-all font-semibold">{order.orderNumber}</p>
                            <SyncStatusBadge recordId={order.id} dataType="orders" />
                          </div>
                          <p className="text-sm text-muted-foreground">
                            {format(new Date(order.createdAt), "MMM dd, yyyy")}
                          </p>
                        </div>
                        <div className="flex gap-2">
                          <Badge variant={getStatusBadgeVariant(order.status)}>
                            {order.status}
                          </Badge>
                        </div>
                      </div>

                      <Separator className="my-3" />

                      <div className="space-y-2 mb-4">
                        <div className="flex justify-between text-sm">
                          <span className="text-muted-foreground">Customer:</span>
                          <span className="font-medium">{order.customerName || "Walk-in"}</span>
                        </div>
                        <div className="flex justify-between text-sm">
                          <span className="text-muted-foreground">Items:</span>
                          <span className="font-medium">{order.items.length}</span>
                        </div>
                        <div className="flex justify-between text-sm">
                          <span className="text-muted-foreground">Payment:</span>
                          <Badge variant={getPaymentBadgeVariant(order.paymentMethod)} className="text-xs">
                            {order.paymentMethod}
                          </Badge>
                        </div>
                        <div className="flex justify-between">
                          <span className="text-sm text-muted-foreground">Total:</span>
                          <span className="font-bold">{formatCurrency(order.total)}</span>
                        </div>
                      </div>

                      <div className="mb-2 text-sm">Paid: {formatCurrency(orderPaid(order))} · Receivable Amount: {formatCurrency(orderDue(order))} · {order.paymentStatus}</div>
                      {orderDue(order) > 0 && <Button asChild variant="outline" size="sm" className="mb-2"><Link to={`/receivable-amount?customer=${encodeURIComponent(customerKey(order) ?? '')}`}>Receive Payment</Link></Button>}
                      <div className="flex flex-wrap gap-2">
                        <SaleShareActions order={order} />
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => handleViewDetails(order)}
                          className="flex-1 gap-2"
                        >
                          <Eye className="h-4 w-4" />
                          View
                        </Button>
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => handlePrintReceipt(order)}
                          className="flex-1 gap-2"
                        >
                          <Printer className="h-4 w-4" />
                          Print
                        </Button>
                        <Button variant="outline" size="sm" className="gap-2 text-destructive" aria-label={`Delete sale ${order.orderNumber}`} onClick={() => setOrderToDelete(order)}>
                          <Trash2 className="h-4 w-4" />Delete
                        </Button>
                      </div>
                    </CardContent>
                  </Card>
                ))}
              </div>
            </>
          )}
        </CardContent>
      </Card>

      {selectedOrder && (
        <>
          <PrintReceipt
            open={isPrintDialogOpen}
            onOpenChange={setIsPrintDialogOpen}
            order={selectedOrder}
          />

          <Dialog open={isDetailsDialogOpen} onOpenChange={setIsDetailsDialogOpen}>
            <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
              <DialogHeader>
                <DialogTitle className="flex items-center gap-2">
                  <Receipt className="h-5 w-5" />
                  Order Details - {selectedOrder.orderNumber}
                </DialogTitle>
                <DialogDescription>
                  {format(new Date(selectedOrder.createdAt), "MMMM dd, yyyy 'at' HH:mm")}
                </DialogDescription>
              </DialogHeader>

              <div className="space-y-6">
                {/* Customer Info */}
                <div>
                  <h3 className="font-semibold mb-3 flex items-center gap-2">
                    <User className="h-4 w-4" />
                    Customer Information
                  </h3>
                  <Card>
                    <CardContent className="pt-6 space-y-2">
                      <div className="flex justify-between">
                        <span className="text-muted-foreground">Name:</span>
                        <span className="font-medium">{selectedOrder.customerName || "Walk-in Customer"}</span>
                      </div>
                      {selectedOrder.customerEmail && (
                        <div className="flex justify-between">
                          <span className="text-muted-foreground">Email:</span>
                          <span className="font-medium">{selectedOrder.customerEmail}</span>
                        </div>
                      )}
                      {selectedOrder.customerPhone && (
                        <div className="flex justify-between">
                          <span className="text-muted-foreground">Phone:</span>
                          <span className="font-medium">{selectedOrder.customerPhone}</span>
                        </div>
                      )}
                    </CardContent>
                  </Card>
                </div>

                {/* Order Items */}
                <div>
                  <h3 className="font-semibold mb-3 flex items-center gap-2">
                    <ShoppingBag className="h-4 w-4" />
                    Order Items
                  </h3>
                  <Card>
                    <CardContent className="pt-6">
                      <div className="space-y-3">
                        {selectedOrder.items.map((item, index) => (
                          <div key={index} className="flex justify-between items-center pb-3 border-b last:border-0 last:pb-0">
                            <div className="flex-1">
                              <p className="font-medium">{item.productName}</p>
                              <p className="text-sm text-muted-foreground">
                                {formatCurrency(item.price)} × {item.quantity} {item.unit || ""}
                              </p>
                            </div>
                            <p className="font-semibold">{formatCurrency(item.total)}</p>
                          </div>
                        ))}
                      </div>
                    </CardContent>
                  </Card>
                </div>

                {/* Order Summary */}
                <div>
                  <h3 className="font-semibold mb-3 flex items-center gap-2">
                    <DollarSign className="h-4 w-4" />
                    Order Summary
                  </h3>
                  <Card>
                    <CardContent className="pt-6 space-y-3">
                      <div className="flex justify-between">
                        <span className="text-muted-foreground">Subtotal:</span>
                        <span>{formatCurrency(selectedOrder.subtotal)}</span>
                      </div>
                      {selectedOrder.discount > 0 && (
                        <div className="flex justify-between text-green-600">
                          <span>Discount:</span>
                          <span>-{formatCurrency(selectedOrder.discount)}</span>
                        </div>
                      )}
                      <div className="flex justify-between">
                        <span className="text-muted-foreground">Tax:</span>
                        <span>{formatCurrency(selectedOrder.tax)}</span>
                      </div>
                      <Separator />
                      <div className="flex justify-between text-lg font-bold">
                        <span>Total:</span>
                        <span>{formatCurrency(selectedOrder.total)}</span>
                      </div>

                      <Separator />

                      <div className="flex justify-between items-center pt-2">
                        <span className="text-muted-foreground">Payment Method:</span>
                        <Badge variant={getPaymentBadgeVariant(selectedOrder.paymentMethod)}>
                          {selectedOrder.paymentSplits && selectedOrder.paymentSplits.length > 1 
                            ? `Split (${selectedOrder.paymentSplits.length} methods)` 
                            : selectedOrder.paymentMethod}
                        </Badge>
                      </div>
                      
                      <div className="flex justify-between"><span>Amount Received</span><span>{formatCurrency(orderPaid(selectedOrder))}</span></div>
                      <div className="flex justify-between font-semibold"><span>Receivable Amount</span><span>{formatCurrency(orderDue(selectedOrder))}</span></div>
                      {orderDue(selectedOrder) > 0 && <Button asChild><Link to={`/receivable-amount?customer=${encodeURIComponent(customerKey(selectedOrder) ?? '')}`}>Receive Payment</Link></Button>}
                      {/* Split Payment Details */}
                      {selectedOrder.paymentSplits && selectedOrder.paymentSplits.length > 0 && (
                        <div className="space-y-2 pt-2 border-t">
                          <span className="text-sm font-medium">Payment Breakdown:</span>
                          {selectedOrder.paymentSplits.map((split, idx) => (
                            <div key={split.id} className="flex justify-between items-center text-sm pl-4">
                              <div className="flex flex-col">
                                <span className="text-muted-foreground capitalize">{split.method}</span>
                                {split.reference && (
                                  <span className="text-xs text-muted-foreground">Ref: {split.reference}</span>
                                )}
                              </div>
                              <span className="font-medium">{formatCurrency(split.amount)}</span>
                            </div>
                          ))}
                        </div>
                      )}

                      <div className="flex justify-between items-center">
                        <span className="text-muted-foreground">Status:</span>
                        <Badge variant={getStatusBadgeVariant(selectedOrder.status)}>
                          {selectedOrder.status}
                        </Badge>
                      </div>
                    </CardContent>
                  </Card>
                </div>

                {/* Notes */}
                {selectedOrder.notes && (
                  <div>
                    <h3 className="font-semibold mb-3">Notes</h3>
                    <Card>
                      <CardContent className="pt-6">
                        <p className="text-sm text-muted-foreground">{selectedOrder.notes}</p>
                      </CardContent>
                    </Card>
                  </div>
                )}
              </div>

              <div className="flex gap-2 justify-end pt-4">
                <Button
                  variant="outline"
                  onClick={() => {
                    setIsDetailsDialogOpen(false);
                    setIsPrintDialogOpen(true);
                  }}
                  className="gap-2"
                >
                  <Printer className="h-4 w-4" />
                  Print Receipt
                </Button>
                <Button onClick={() => setIsDetailsDialogOpen(false)}>
                  Close
                </Button>
              </div>
            </DialogContent>
          </Dialog>
        </>
      )}
      <AlertDialog open={!!orderToDelete} onOpenChange={open => { if (!open && !deleting) setOrderToDelete(null); }}>
        <AlertDialogContent className="max-w-[calc(100vw-2rem)] sm:max-w-lg">
          <AlertDialogHeader>
            <AlertDialogTitle>Delete sale from history?</AlertDialogTitle>
            <AlertDialogDescription>
              {orderToDelete?.orderNumber} · {orderToDelete ? formatCurrency(orderToDelete.total) : ""} · {orderToDelete?.items.length} items.
              This permanently removes this sale from history and sales reports. No payment is refunded and stock, customer balances, and loyalty points stay unchanged.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={deleting}>Cancel</AlertDialogCancel>
            <Button variant="destructive" disabled={deleting} onClick={handleDelete} className="gap-2"><Trash2 className="h-4 w-4" />{deleting ? "Deleting…" : "Delete Sale"}</Button>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}
