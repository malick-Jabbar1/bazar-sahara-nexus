import { useState, useEffect } from "react";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { loyaltyStorage } from "@/lib/loyaltyStorage";
import { LoyaltyTier } from "@/types";

export function LoyaltyTiersTable() {
  const [tiers, setTiers] = useState<LoyaltyTier[]>([]);

  useEffect(() => {
    setTiers(loyaltyStorage.getTiers().sort((a, b) => a.minPoints - b.minPoints));
  }, []);

  return (
    <Table>
      <TableHeader>
        <TableRow>
          <TableHead>Tier Name</TableHead>
          <TableHead>Minimum Points</TableHead>
          <TableHead>Discount</TableHead>
          <TableHead>Color</TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {tiers.map((tier) => (
          <TableRow key={tier.id}>
            <TableCell className="font-medium">{tier.name}</TableCell>
            <TableCell>{tier.minPoints}</TableCell>
            <TableCell>
              <Badge variant="secondary">{tier.discount}% off</Badge>
            </TableCell>
            <TableCell>
              <div className="flex items-center gap-2">
                <div 
                  className="w-6 h-6 rounded-full border" 
                  style={{ backgroundColor: tier.color }}
                />
                <span className="text-sm text-muted-foreground">{tier.color}</span>
              </div>
            </TableCell>
          </TableRow>
        ))}
      </TableBody>
    </Table>
  );
}
