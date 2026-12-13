import { receivePurchase } from "@/lib/purchaseReceipt";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import * as z from "zod";
import { Button } from "@/components/ui/button";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { useToast } from "@/hooks/use-toast";
import { purchaseOrderStorage, supplierStorage, productStorage } from "@/lib/storage";
import { syncManager } from "@/lib/syncManager";
import { PurchaseOrderItem } from "@/types";
import { Plus, Trash2 } from "lucide-react";
import { purchaseTotals } from "@/lib/profitAnalysis";
import { Card } from "@/components/ui/card";

const formSchema = z.object({
  supplierId: z.string().min(1, "Supplier is required"),
  status: z.enum(["draft", "sent", "confirmed", "received", "cancelled"]),
  expectedDate: z.string().optional(),
  notes: z.string().optional(),
  taxRate: z.number().finite().min(0, "Tax rate must be zero or greater"),
});

interface CreatePurchaseOrderFormProps {
  onSuccess: () => void;
}

export const CreatePurchaseOrderForm = ({ onSuccess }: CreatePurchaseOrderFormProps) => {
  const { toast } = useToast();
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [items, setItems] = useState<PurchaseOrderItem[]>([]);
  const [selectedProductId, setSelectedProductId] = useState("");
  const [quantity, setQuantity] = useState(1);

  const suppliers = supplierStorage.getAll();
  const products = productStorage.getAll();

  const form = useForm<z.infer<typeof formSchema>>({
    resolver: zodResolver(formSchema),
    defaultValues: {
      status: "draft",
      taxRate: 0,
      notes: "",
    },
  });

  const addItem = () => {
    if (!selectedProductId) {
      toast({
        title: "Error",
        description: "Please select a product",
        variant: "destructive",
      });
      return;
    }

    if (!Number.isFinite(quantity) || quantity <= 0) { toast({ title: "Invalid quantity", description: "Quantity must be greater than zero.", variant: "destructive" }); return; }
    const product = productStorage.getById(selectedProductId);
    if (!product) return;

    const existingItem = items.find(i => i.productId === selectedProductId);
    if (existingItem) {
      toast({
        title: "Error",
        description: "Product already added",
        variant: "destructive",
      });
      return;
    }

    const newItem: PurchaseOrderItem = {
      productId: product.id,
      productName: product.name,
      quantity: quantity,
      cost: product.cost,
      total: product.cost * quantity,
    };

    setItems([...items, newItem]);
    setSelectedProductId("");
    setQuantity(1);
  };

  const removeItem = (productId: string) => {
    setItems(items.filter(i => i.productId !== productId));
  };

  const updateQuantity = (productId: string, newQuantity: number) => {
    setItems(items.map(item => {
      if (item.productId === productId) {
        return {
          ...item,
          quantity: newQuantity,
          total: item.cost * newQuantity,
        };
      }
      return item;
    }));
  };

  const calculateTotals = () => {
    const subtotal = items.reduce((sum, item) => sum + item.total, 0);
    const rate = form.watch("taxRate");
    return purchaseTotals(subtotal, Number.isFinite(rate) && rate >= 0 ? rate : 0);
  };

  const onSubmit = async (values: z.infer<typeof formSchema>) => {
    if (items.length === 0) {
      toast({
        title: "Error",
        description: "Please add at least one item",
        variant: "destructive",
      });
      return;
    }

    setIsSubmitting(true);
    try {
      const supplier = supplierStorage.getAll().find(s => s.id === values.supplierId);
      if (!supplier) {
        toast({
          title: "Error",
          description: "Supplier not found",
          variant: "destructive",
        });
        return;
      }

      if (items.some(i => !Number.isFinite(i.quantity) || i.quantity <= 0 || !Number.isFinite(i.cost) || i.cost < 0)) throw new Error("Every quantity must be greater than zero.");
      const { subtotal, tax, total } = purchaseTotals(items.reduce((sum, item) => sum + item.total, 0), values.taxRate);

      const beforePurchases = purchaseOrderStorage.getAll();
      const purchaseOrder = purchaseOrderStorage.add({
        supplierId: values.supplierId,
        supplierName: supplier.name,
        items: items,
        subtotal,
        tax,
        total,
        status: values.status === "received" ? "confirmed" : values.status,
        expectedDate: values.expectedDate,
        notes: values.notes,
      });

      if (values.status === "received") {
        try { receivePurchase(purchaseOrder.id, purchaseOrder.poNumber); }
        catch (error) { purchaseOrderStorage.save(beforePurchases); throw error; }
        syncManager.syncProducts(); syncManager.syncSupplierLedger();
      }
      syncManager.syncPurchaseOrders();

      toast({
        title: "Success",
        description: `Purchase order ${purchaseOrder.poNumber} created successfully`,
      });

      form.reset();
      setItems([]);
      onSuccess();
    } catch (error) {
      toast({
        title: "Error",
        description: error instanceof Error ? error.message : "Failed to create purchase order",
        variant: "destructive",
      });
    } finally {
      setIsSubmitting(false);
    }
  };

  const { subtotal, tax, total } = calculateTotals();

  return (
    <Form {...form}>
      <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
        <div className="grid grid-cols-2 gap-4">
          <FormField
            control={form.control}
            name="supplierId"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Supplier</FormLabel>
                <Select onValueChange={field.onChange} defaultValue={field.value}>
                  <FormControl>
                    <SelectTrigger>
                      <SelectValue placeholder="Select supplier" />
                    </SelectTrigger>
                  </FormControl>
                  <SelectContent>
                    {suppliers.map((supplier) => (
                      <SelectItem key={supplier.id} value={supplier.id}>
                        {supplier.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                <FormMessage />
              </FormItem>
            )}
          />

          <FormField
            control={form.control}
            name="status"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Status</FormLabel>
                <Select onValueChange={field.onChange} defaultValue={field.value}>
                  <FormControl>
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                  </FormControl>
                  <SelectContent>
                    <SelectItem value="draft">Draft</SelectItem>
                    <SelectItem value="sent">Sent</SelectItem>
                    <SelectItem value="confirmed">Confirmed</SelectItem>
                    <SelectItem value="received">Received</SelectItem>
                    <SelectItem value="cancelled">Cancelled</SelectItem>
                  </SelectContent>
                </Select>
                <FormMessage />
              </FormItem>
            )}
          />
        </div>

        <FormField
          control={form.control}
          name="expectedDate"
          render={({ field }) => (
            <FormItem>
              <FormLabel>Expected Delivery Date (Optional)</FormLabel>
              <FormControl>
                <Input type="date" {...field} />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />

        <FormField control={form.control} name="taxRate" render={({ field }) => (
          <FormItem>
            <FormLabel>Tax Rate (%) — Optional</FormLabel>
            <FormControl><Input type="number" min="0" step="any" {...field} onChange={e => field.onChange(e.target.value === "" ? 0 : Number(e.target.value))} /></FormControl>
            <FormMessage />
          </FormItem>
        )} />

        {/* Add Items Section */}
        <div className="space-y-2">
          <FormLabel>Add Products</FormLabel>
          <div className="flex gap-2">
            <Select value={selectedProductId} onValueChange={setSelectedProductId}>
              <SelectTrigger className="flex-1">
                <SelectValue placeholder="Select product" />
              </SelectTrigger>
              <SelectContent>
                {products.map((product) => (
                  <SelectItem key={product.id} value={product.id}>
                    {product.name} (Purchase Price: PKR {product.cost.toFixed(2)})
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <Input
              type="number"
              min="0.001" step="0.001"
              value={quantity}
              onChange={(e) => setQuantity(Number(e.target.value))}
              className="w-24"
              placeholder="Qty"
            />
            <Button type="button" onClick={addItem}>
              <Plus className="h-4 w-4" />
            </Button>
          </div>
        </div>

        {/* Items List */}
        {items.length > 0 && (
          <div className="space-y-2">
            <FormLabel>Order Items</FormLabel>
            {items.map((item) => (
              <Card key={item.productId} className="p-3">
                <div className="flex items-center justify-between">
                  <div className="flex-1">
                    <p className="font-medium">{item.productName}</p>
                    <p className="text-sm text-muted-foreground">
                      PKR {item.cost.toFixed(2)} × {item.quantity}
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <Input
                      type="number"
                      min="0.001" step="0.001"
                      value={item.quantity}
                      onChange={(e) => updateQuantity(item.productId, Number(e.target.value))}
                      className="w-20"
                    />
                    <p className="font-medium w-24 text-right">PKR {item.total.toFixed(2)}</p>
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      onClick={() => removeItem(item.productId)}
                    >
                      <Trash2 className="h-4 w-4 text-destructive" />
                    </Button>
                  </div>
                </div>
              </Card>
            ))}

            {/* Totals */}
            <Card className="p-4 bg-muted/50">
              <div className="space-y-2">
                <div className="flex justify-between text-sm">
                  <span>Subtotal:</span>
                  <span>PKR {subtotal.toFixed(2)}</span>
                </div>
                <div className="flex justify-between text-sm">
                  <span>Tax:</span>
                  <span>PKR {tax.toFixed(2)}</span>
                </div>
                <div className="flex justify-between font-bold text-lg pt-2 border-t">
                  <span>Total:</span>
                  <span>PKR {total.toFixed(2)}</span>
                </div>
              </div>
            </Card>
          </div>
        )}

        <FormField
          control={form.control}
          name="notes"
          render={({ field }) => (
            <FormItem>
              <FormLabel>Notes (Optional)</FormLabel>
              <FormControl>
                <Textarea 
                  placeholder="Add any additional notes..."
                  {...field}
                />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />

        <div className="flex justify-end gap-2">
          <Button type="submit" disabled={isSubmitting || items.length === 0}>
            {isSubmitting ? "Creating..." : "Create Purchase Order"}
          </Button>
        </div>
      </form>
    </Form>
  );
}
