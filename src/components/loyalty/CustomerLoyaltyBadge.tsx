import { Badge } from "@/components/ui/badge";
import { Award } from "lucide-react";
import { loyaltyStorage } from "@/lib/loyaltyStorage";

interface CustomerLoyaltyBadgeProps {
  customerId: string;
}

export function CustomerLoyaltyBadge({ customerId }: CustomerLoyaltyBadgeProps) {
  const customerLoyalty = loyaltyStorage.getCustomerLoyalty(customerId);
  const currentTier = loyaltyStorage.getTierByPoints(customerLoyalty.totalPoints);

  return (
    <Badge 
      variant="outline" 
      className="gap-1"
      style={{ 
        borderColor: currentTier.color,
        color: currentTier.color 
      }}
    >
      <Award className="h-3 w-3" />
      {currentTier.name} • {customerLoyalty.totalPoints} pts
    </Badge>
  );
}
