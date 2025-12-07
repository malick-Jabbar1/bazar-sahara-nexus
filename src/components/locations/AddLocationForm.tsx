import { useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import * as z from "zod";
import { locationStorage } from "@/lib/locationStorage";
import { Button } from "@/components/ui/button";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { toast } from "sonner";
import { sendWebSocketMessage } from "@/lib/websocket";
import { NotificationPreference } from "@/types";

const formSchema = z.object({
  name: z.string().min(1, "Name is required"),
  address: z.string().optional(),
  phone: z.string().optional(),
  notificationEmail: z.string().email("Invalid email").optional().or(z.literal("")),
  notificationPhone: z.string().optional(),
  notificationPreference: z.enum(["email", "sms", "both"]),
  isActive: z.boolean(),
});

interface AddLocationFormProps {
  onSuccess: () => void;
}

export function AddLocationForm({ onSuccess }: AddLocationFormProps) {
  const [isSubmitting, setIsSubmitting] = useState(false);

  const form = useForm<z.infer<typeof formSchema>>({
    resolver: zodResolver(formSchema),
    defaultValues: {
      name: "",
      address: "",
      phone: "",
      notificationEmail: "",
      notificationPhone: "",
      notificationPreference: "both" as NotificationPreference,
      isActive: true,
    },
  });

  const onSubmit = async (values: z.infer<typeof formSchema>) => {
    setIsSubmitting(true);
    try {
      locationStorage.add({
        name: values.name,
        address: values.address || undefined,
        phone: values.phone || undefined,
        notificationEmail: values.notificationEmail || undefined,
        notificationPhone: values.notificationPhone || undefined,
        notificationPreference: values.notificationPreference as NotificationPreference,
        isActive: values.isActive,
      });

      sendWebSocketMessage({
        type: "DASHBOARD_REFRESH",
        data: { entity: "locations" },
        timestamp: new Date().toISOString(),
      });

      toast.success("Location added successfully");
      form.reset();
      onSuccess();
    } catch (error) {
      toast.error("Failed to add location");
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <Form {...form}>
      <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
        <FormField
          control={form.control}
          name="name"
          render={({ field }) => (
            <FormItem>
              <FormLabel>Location Name *</FormLabel>
              <FormControl>
                <Input placeholder="Main Warehouse" {...field} />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />

        <FormField
          control={form.control}
          name="address"
          render={({ field }) => (
            <FormItem>
              <FormLabel>Address</FormLabel>
              <FormControl>
                <Input placeholder="123 Main Street" {...field} />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />

        <FormField
          control={form.control}
          name="phone"
          render={({ field }) => (
            <FormItem>
              <FormLabel>Phone</FormLabel>
              <FormControl>
                <Input placeholder="+1-555-0123" {...field} />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />

        <FormField
          control={form.control}
          name="notificationEmail"
          render={({ field }) => (
            <FormItem>
              <FormLabel>Notification Email</FormLabel>
              <FormControl>
                <Input placeholder="manager@example.com" type="email" {...field} />
              </FormControl>
              <FormMessage />
              <p className="text-xs text-muted-foreground">
                Receives email notifications for transfer requests
              </p>
            </FormItem>
          )}
        />

        <FormField
          control={form.control}
          name="notificationPhone"
          render={({ field }) => (
            <FormItem>
              <FormLabel>Notification Phone (SMS)</FormLabel>
              <FormControl>
                <Input placeholder="+1-555-0123" {...field} />
              </FormControl>
              <FormMessage />
              <p className="text-xs text-muted-foreground">
                Receives SMS notifications for transfer requests
              </p>
            </FormItem>
          )}
        />

        <FormField
          control={form.control}
          name="notificationPreference"
          render={({ field }) => (
            <FormItem>
              <FormLabel>Notification Preference</FormLabel>
              <Select onValueChange={field.onChange} defaultValue={field.value}>
                <FormControl>
                  <SelectTrigger>
                    <SelectValue placeholder="Select notification type" />
                  </SelectTrigger>
                </FormControl>
                <SelectContent>
                  <SelectItem value="email">Email Only</SelectItem>
                  <SelectItem value="sms">SMS Only</SelectItem>
                  <SelectItem value="both">Both Email & SMS</SelectItem>
                </SelectContent>
              </Select>
              <FormMessage />
              <p className="text-xs text-muted-foreground">
                Choose how to receive transfer notifications
              </p>
            </FormItem>
          )}
        />

        <FormField
          control={form.control}
          name="isActive"
          render={({ field }) => (
            <FormItem className="flex items-center justify-between rounded-lg border p-3">
              <FormLabel className="cursor-pointer">Active Location</FormLabel>
              <FormControl>
                <Switch checked={field.value} onCheckedChange={field.onChange} />
              </FormControl>
            </FormItem>
          )}
        />

        <Button type="submit" className="w-full" disabled={isSubmitting}>
          {isSubmitting ? "Adding..." : "Add Location"}
        </Button>
      </form>
    </Form>
  );
}
