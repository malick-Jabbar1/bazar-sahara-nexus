import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { CustomerLoyalty } from "@/types";
import { customerStorage } from "@/lib/storage";
import { loyaltyStorage } from "@/lib/loyaltyStorage";
import { Gift, QrCode } from "lucide-react";
import { useState } from "react";
import { RedeemPointsDialog } from "./RedeemPointsDialog";
import { CustomerQRCode } from "./CustomerQRCode";

interface CustomerLoyaltyTableProps {
  customerLoyalties: CustomerLoyalty[];
  onUpdate: () => void;
}

export function CustomerLoyaltyTable({ customerLoyalties, onUpdate }: CustomerLoyaltyTableProps) {
  const customers = customerStorage.getAll();
  const tiers = loyaltyStorage.getTiers();
  const [selectedCustomer, setSelectedCustomer] = useState<string | null>(null);
  const [qrCustomer, setQrCustomer] = useState<{ id: string; name: string } | null>(null);

  const getCustomerName = (customerId: string) => {
    const customer = customers.find(c => c.id === customerId);
    return customer?.name || 'Unknown';
  };

  const getTierInfo = (tierId: string) => {
    return tiers.find(t => t.id === tierId);
  };

  return (
    <>
      <div className="overflow-x-auto">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Customer</TableHead>
              <TableHead>Current Tier</TableHead>
              <TableHead>Total Points</TableHead>
              <TableHead>Lifetime Points</TableHead>
              <TableHead>Discount</TableHead>
              <TableHead>Actions</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {customerLoyalties.length === 0 ? (
              <TableRow>
                <TableCell colSpan={6} className="text-center text-muted-foreground">
                  No loyalty data yet
                </TableCell>
              </TableRow>
            ) : (
              customerLoyalties
                .sort((a, b) => b.totalPoints - a.totalPoints)
                .map((loyalty) => {
                  const tier = getTierInfo(loyalty.currentTier);
                  return (
                    <TableRow key={loyalty.customerId}>
                      <TableCell className="font-medium">
                        {getCustomerName(loyalty.customerId)}
                      </TableCell>
                      <TableCell>
                        {tier && (
                          <Badge 
                            variant="outline"
                            style={{ 
                              borderColor: tier.color,
                              color: tier.color 
                            }}
                          >
                            {tier.name}
                          </Badge>
                        )}
                      </TableCell>
                      <TableCell className="font-semibold">
                        {loyalty.totalPoints}
                      </TableCell>
                      <TableCell className="text-muted-foreground">
                        {loyalty.lifetimePoints}
                      </TableCell>
                      <TableCell>
                        <Badge variant="secondary">{tier?.discount}% off</Badge>
                      </TableCell>
                      <TableCell>
                        <div className="flex gap-2">
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => setQrCustomer({ id: loyalty.customerId, name: getCustomerName(loyalty.customerId) })}
                          >
                            <QrCode className="h-4 w-4" />
                          </Button>
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => setSelectedCustomer(loyalty.customerId)}
                            disabled={loyalty.totalPoints === 0}
                          >
                            <Gift className="h-4 w-4 mr-1" />
                            Redeem
                          </Button>
                        </div>
                      </TableCell>
                    </TableRow>
                  );
                })
            )}
          </TableBody>
        </Table>
      </div>

      {selectedCustomer && (
        <RedeemPointsDialog
          customerId={selectedCustomer}
          open={!!selectedCustomer}
          onOpenChange={(open) => !open && setSelectedCustomer(null)}
          onSuccess={onUpdate}
        />
      )}

      {qrCustomer && (
        <CustomerQRCode
          customerId={qrCustomer.id}
          customerName={qrCustomer.name}
          open={!!qrCustomer}
          onOpenChange={(open) => !open && setQrCustomer(null)}
        />
      )}
    </>
  );
}
