import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Award, TrendingUp, Users, Gift } from "lucide-react";
import { LoyaltyTransaction, CustomerLoyalty } from "@/types";

interface LoyaltyStatsProps {
  transactions: LoyaltyTransaction[];
  customerLoyalties: CustomerLoyalty[];
}

export function LoyaltyStats({ transactions, customerLoyalties }: LoyaltyStatsProps) {
  const totalPointsIssued = transactions
    .filter(t => t.type === 'earned')
    .reduce((sum, t) => sum + t.points, 0);

  const totalPointsRedeemed = transactions
    .filter(t => t.type === 'redeemed')
    .reduce((sum, t) => sum + t.points, 0);

  const activeMembers = customerLoyalties.filter(c => c.totalPoints > 0).length;

  const avgPointsPerCustomer = activeMembers > 0 
    ? Math.round(customerLoyalties.reduce((sum, c) => sum + c.totalPoints, 0) / activeMembers)
    : 0;

  return (
    <div className="grid gap-4 md:grid-cols-4">
      <Card>
        <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
          <CardTitle className="text-sm font-medium">Active Members</CardTitle>
          <Users className="h-4 w-4 text-muted-foreground" />
        </CardHeader>
        <CardContent>
          <div className="text-2xl font-bold">{activeMembers}</div>
          <p className="text-xs text-muted-foreground">
            Customers with points
          </p>
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
          <CardTitle className="text-sm font-medium">Points Issued</CardTitle>
          <Award className="h-4 w-4 text-muted-foreground" />
        </CardHeader>
        <CardContent>
          <div className="text-2xl font-bold">{totalPointsIssued.toLocaleString()}</div>
          <p className="text-xs text-muted-foreground">
            Total earned points
          </p>
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
          <CardTitle className="text-sm font-medium">Points Redeemed</CardTitle>
          <Gift className="h-4 w-4 text-muted-foreground" />
        </CardHeader>
        <CardContent>
          <div className="text-2xl font-bold">{totalPointsRedeemed.toLocaleString()}</div>
          <p className="text-xs text-muted-foreground">
            Total redeemed points
          </p>
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
          <CardTitle className="text-sm font-medium">Avg Points/Customer</CardTitle>
          <TrendingUp className="h-4 w-4 text-muted-foreground" />
        </CardHeader>
        <CardContent>
          <div className="text-2xl font-bold">{avgPointsPerCustomer}</div>
          <p className="text-xs text-muted-foreground">
            Average balance
          </p>
        </CardContent>
      </Card>
    </div>
  );
}
