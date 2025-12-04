import { useState, useEffect } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import * as z from "zod";
import { Location, Product } from "@/types";
import { locationStorage, transferStorage } from "@/lib/locationStorage";
import { productStorage } from "@/lib/storage";
import { Button } from "@/components/ui/button";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { toast } from "sonner";
import { sendWebSocketMessage } from "@/lib/websocket";

const formSchema = z.object({
  fromLocationId: z.string().min(1, "Source location is required"),
  toLocationId: z.string().min(1, "Destination location is required"),
  productId: z.string().min(1, "Product is required"),
  quantity: z.coerce.number().min(1, "Quantity must be at least 1"),
  notes: z.string().optional(),
}).refine((data) => data.fromLocationId !== data.toLocationId, {
  message: "Source and destination must be different",
  path: ["toLocationId"],
});

interface CreateTransferFormProps {
  onSuccess: () => void;
}

export function CreateTransferForm({ onSuccess }: CreateTransferFormProps) {
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [locations, setLocations] = useState<Location[]>([]);
  const [products, setProducts] = useState<Product[]>([]);

  const form = useForm<z.infer<typeof formSchema>>({
    resolver: zodResolver(formSchema),
    defaultValues: {
      fromLocationId: "",
      toLocationId: "",
      productId: "",
      quantity: 1,
      notes: "",
    },
  });

  useEffect(() => {
    setLocations(locationStorage.getAll().filter(l => l.isActive));
    setProducts(productStorage.getAll().filter(p => p.isActive && p.stock > 0));
  }, []);

  const selectedProduct = products.find(p => p.id === form.watch("productId"));

  const onSubmit = async (values: z.infer<typeof formSchema>) => {
    setIsSubmitting(true);
    try {
      const fromLocation = locations.find(l => l.id === values.fromLocationId);
      const toLocation = locations.find(l => l.id === values.toLocationId);
      const product = products.find(p => p.id === values.productId);

      if (!fromLocation || !toLocation || !product) {
        toast.error("Invalid selection");
        return;
      }

      if (values.quantity > product.stock) {
        toast.error("Insufficient stock for transfer");
        return;
      }

      transferStorage.add({
        fromLocationId: values.fromLocationId,
        fromLocationName: fromLocation.name,
        toLocationId: values.toLocationId,
        toLocationName: toLocation.name,
        productId: values.productId,
        productName: product.name,
        quantity: values.quantity,
        status: 'pending',
        notes: values.notes || undefined,
        requestedBy: "Admin",
      });

      sendWebSocketMessage({
        type: "DASHBOARD_REFRESH",
        data: { entity: "transfers" },
        timestamp: new Date().toISOString(),
      });

      toast.success("Transfer request created successfully");
      form.reset();
      onSuccess();
    } catch (error) {
      toast.error("Failed to create transfer request");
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
              <FormLabel>Product *</FormLabel>
              <Select onValueChange={field.onChange} value={field.value}>
                <FormControl>
                  <SelectTrigger>
                    <SelectValue placeholder="Select product" />
                  </SelectTrigger>
                </FormControl>
                <SelectContent>
                  {products.map((product) => (
                    <SelectItem key={product.id} value={product.id}>
                      {product.name} (Stock: {product.stock})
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
            name="fromLocationId"
            render={({ field }) => (
              <FormItem>
                <FormLabel>From Location *</FormLabel>
                <Select onValueChange={field.onChange} value={field.value}>
                  <FormControl>
                    <SelectTrigger>
                      <SelectValue placeholder="Select source" />
                    </SelectTrigger>
                  </FormControl>
                  <SelectContent>
                    {locations.map((location) => (
                      <SelectItem key={location.id} value={location.id}>
                        {location.name}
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
            name="toLocationId"
            render={({ field }) => (
              <FormItem>
                <FormLabel>To Location *</FormLabel>
                <Select onValueChange={field.onChange} value={field.value}>
                  <FormControl>
                    <SelectTrigger>
                      <SelectValue placeholder="Select destination" />
                    </SelectTrigger>
                  </FormControl>
                  <SelectContent>
                    {locations.map((location) => (
                      <SelectItem key={location.id} value={location.id}>
                        {location.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                <FormMessage />
              </FormItem>
            )}
          />
        </div>

        <FormField
          control={form.control}
          name="quantity"
          render={({ field }) => (
            <FormItem>
              <FormLabel>Quantity *</FormLabel>
              <FormControl>
                <Input
                  type="number"
                  min={1}
                  max={selectedProduct?.stock || 999999}
                  {...field}
                />
              </FormControl>
              {selectedProduct && (
                <p className="text-xs text-muted-foreground">
                  Available: {selectedProduct.stock} {selectedProduct.unit}s
                </p>
              )}
              <FormMessage />
            </FormItem>
          )}
        />

        <FormField
          control={form.control}
          name="notes"
          render={({ field }) => (
            <FormItem>
              <FormLabel>Notes</FormLabel>
              <FormControl>
                <Textarea
                  placeholder="Optional notes about this transfer..."
                  {...field}
                />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />

        <Button type="submit" className="w-full" disabled={isSubmitting}>
          {isSubmitting ? "Creating..." : "Create Transfer Request"}
        </Button>
      </form>
    </Form>
  );
}
