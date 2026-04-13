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
import { adjustmentStorage, productStorage } from "@/lib/storage";
import { syncManager } from "@/lib/syncManager";
import { logAuditEvent } from "@/lib/auditLog";
import { StockAdjustment } from "@/types";

const formSchema = z.object({
  productId: z.string().min(1, "Product is required"),
  type: z.enum(["increase", "decrease"]),
  quantity: z.coerce.number().min(1, "Quantity must be at least 1"),
  reason: z.enum(["damaged", "theft", "loss", "found", "correction", "other"]),
  notes: z.string().optional(),
});

interface CreateAdjustmentFormProps {
  onSuccess: () => void;
}

export const CreateAdjustmentForm = ({ onSuccess }: CreateAdjustmentFormProps) => {
  const { toast } = useToast();
  const [isSubmitting, setIsSubmitting] = useState(false);
  const products = productStorage.getAll();

  const form = useForm<z.infer<typeof formSchema>>({
    resolver: zodResolver(formSchema),
    defaultValues: {
      type: "decrease",
      quantity: 1,
      reason: "correction",
      notes: "",
    },
  });

  const onSubmit = async (values: z.infer<typeof formSchema>) => {
    setIsSubmitting(true);
    try {
      const product = productStorage.getById(values.productId);
      if (!product) {
        toast({
          title: "Error",
          description: "Product not found",
          variant: "destructive",
        });
        return;
      }

      // Update product stock
      const newStock = values.type === "increase" 
        ? product.stock + values.quantity 
        : product.stock - values.quantity;

      if (newStock < 0) {
        toast({
          title: "Error",
          description: "Cannot reduce stock below 0",
          variant: "destructive",
        });
        return;
      }

      productStorage.update(values.productId, { stock: newStock });

      // Create adjustment record
      const adjustment: StockAdjustment = {
        id: crypto.randomUUID(),
        adjustmentNumber: `ADJ-${Date.now()}`,
        productId: values.productId,
        productName: product.name,
        type: values.type,
        quantity: values.quantity,
        reason: values.reason,
        notes: values.notes,
        createdAt: new Date().toISOString(),
        createdBy: "System User",
      };

      adjustmentStorage.add(adjustment);
      syncManager.syncProducts();

      logAuditEvent("stock_adjustment", {
        product_name: product.name,
        type: values.type,
        quantity: values.quantity,
        reason: values.reason,
        new_stock: newStock,
      });

      toast({
        title: "Success",
        description: `Stock adjusted successfully. ${product.name} stock is now ${newStock}`,
      });

      form.reset();
      onSuccess();
    } catch (error) {
      toast({
        title: "Error",
        description: "Failed to create adjustment",
        variant: "destructive",
      });
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <Form {...form}>
      <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
        <FormField
          control={form.control}
          name="productId"
          render={({ field }) => (
            <FormItem>
              <FormLabel>Product</FormLabel>
              <Select onValueChange={field.onChange} defaultValue={field.value}>
                <FormControl>
                  <SelectTrigger>
                    <SelectValue placeholder="Select product" />
                  </SelectTrigger>
                </FormControl>
                <SelectContent>
                  {products.map((product) => (
                    <SelectItem key={product.id} value={product.id}>
                      {product.name} (Current stock: {product.stock})
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <FormMessage />
            </FormItem>
          )}
        />

        <div className="grid grid-cols-2 gap-4">
          <FormField
            control={form.control}
            name="type"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Adjustment Type</FormLabel>
                <Select onValueChange={field.onChange} defaultValue={field.value}>
                  <FormControl>
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                  </FormControl>
                  <SelectContent>
                    <SelectItem value="increase">Increase</SelectItem>
                    <SelectItem value="decrease">Decrease</SelectItem>
                  </SelectContent>
                </Select>
                <FormMessage />
              </FormItem>
            )}
          />

          <FormField
            control={form.control}
            name="quantity"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Quantity</FormLabel>
                <FormControl>
                  <Input type="number" min="1" {...field} />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />
        </div>

        <FormField
          control={form.control}
          name="reason"
          render={({ field }) => (
            <FormItem>
              <FormLabel>Reason</FormLabel>
              <Select onValueChange={field.onChange} defaultValue={field.value}>
                <FormControl>
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                </FormControl>
                <SelectContent>
                  <SelectItem value="damaged">Damaged Goods</SelectItem>
                  <SelectItem value="theft">Theft</SelectItem>
                  <SelectItem value="loss">Loss</SelectItem>
                  <SelectItem value="found">Found Items</SelectItem>
                  <SelectItem value="correction">Stock Correction</SelectItem>
                  <SelectItem value="other">Other</SelectItem>
                </SelectContent>
              </Select>
              <FormMessage />
            </FormItem>
          )}
        />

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
          <Button type="submit" disabled={isSubmitting}>
            {isSubmitting ? "Creating..." : "Create Adjustment"}
          </Button>
        </div>
      </form>
    </Form>
  );
}
