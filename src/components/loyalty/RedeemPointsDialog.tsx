import { useState } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { loyaltyStorage } from "@/lib/loyaltyStorage";
import { customerStorage } from "@/lib/storage";
import { useToast } from "@/hooks/use-toast";

interface RedeemPointsDialogProps {
  customerId: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSuccess: () => void;
}

export function RedeemPointsDialog({ customerId, open, onOpenChange, onSuccess }: RedeemPointsDialogProps) {
  const [points, setPoints] = useState("");
  const [description, setDescription] = useState("");
  const { toast } = useToast();

  const customerLoyalty = loyaltyStorage.getCustomerLoyalty(customerId);
  const customer = customerStorage.getAll().find(c => c.id === customerId);

  const handleRedeem = () => {
    const pointsToRedeem = parseInt(points);

    if (!pointsToRedeem || pointsToRedeem <= 0) {
      toast({
        title: "Invalid points",
        description: "Please enter a valid number of points",
        variant: "destructive",
      });
      return;
    }

    if (pointsToRedeem > customerLoyalty.totalPoints) {
      toast({
        title: "Insufficient points",
        description: `Customer only has ${customerLoyalty.totalPoints} points`,
        variant: "destructive",
      });
      return;
    }

    loyaltyStorage.addTransaction({
      customerId,
      points: pointsToRedeem,
      type: 'redeemed',
      description: description || 'Points redemption',
    });

    toast({
      title: "Points redeemed",
      description: `Successfully redeemed ${pointsToRedeem} points`,
    });

    onSuccess();
    onOpenChange(false);
    setPoints("");
    setDescription("");
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Redeem Points - {customer?.name}</DialogTitle>
        </DialogHeader>

        <div className="space-y-4">
          <div className="p-4 bg-muted rounded-lg">
            <p className="text-sm text-muted-foreground">Available Points</p>
            <p className="text-2xl font-bold">{customerLoyalty.totalPoints}</p>
          </div>

          <div className="space-y-2">
            <Label htmlFor="points">Points to Redeem</Label>
            <Input
              id="points"
              type="number"
              placeholder="Enter points"
              value={points}
              onChange={(e) => setPoints(e.target.value)}
              max={customerLoyalty.totalPoints}
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor="description">Description (optional)</Label>
            <Textarea
              id="description"
              placeholder="e.g., Discount on purchase"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
            />
          </div>
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button onClick={handleRedeem}>
            Redeem Points
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
