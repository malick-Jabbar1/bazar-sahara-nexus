import { useState } from "react";
import { Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { useAuth } from "@/hooks/useAuth";
import { useToast } from "@/hooks/use-toast";
import { clearStoreBusinessData } from "@/lib/storeDataReset";
import { logAuditEvent } from "@/lib/auditLog";

export function StoreDataReset() {
  const { role } = useAuth();
  const { toast } = useToast();
  const [confirmText, setConfirmText] = useState("");
  if (role !== "admin") return null;

  const handleReset = async () => {
    const removed = clearStoreBusinessData();
    await logAuditEvent("profile_update", { event: "store_data_reset", removedCollections: removed });
    toast({ title: "Store data cleared", description: "All test records were removed. The store now starts empty." });
    setTimeout(() => window.location.reload(), 600);
  };

  return (
    <Card className="border-destructive/50">
      <CardHeader>
        <CardTitle className="flex items-center gap-2 text-destructive">
          <Trash2 className="h-5 w-5" /> Reset store data
        </CardTitle>
        <CardDescription>
          Permanently removes all products, sales, customers, suppliers, stock records, expenses and staff
          saved on this device. Your settings and sign-in stay. Do this on every device that was used for testing.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-3">
        <Label htmlFor="reset-confirm">Type DELETE to confirm</Label>
        <Input id="reset-confirm" value={confirmText} onChange={(e) => setConfirmText(e.target.value)} placeholder="DELETE" />
        <Button variant="destructive" disabled={confirmText !== "DELETE"} onClick={handleReset}>
          Clear all store data
        </Button>
      </CardContent>
    </Card>
  );
}
