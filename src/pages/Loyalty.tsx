import { useState, useEffect } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { LoyaltyTiersTable } from "@/components/loyalty/LoyaltyTiersTable";
import { LoyaltyTransactionsTable } from "@/components/loyalty/LoyaltyTransactionsTable";
import { CustomerLoyaltyTable } from "@/components/loyalty/CustomerLoyaltyTable";
import { LoyaltyStats } from "@/components/loyalty/LoyaltyStats";
import { loyaltyStorage } from "@/lib/loyaltyStorage";
import { LoyaltyTransaction, CustomerLoyalty } from "@/types";

export default function Loyalty() {
  const [transactions, setTransactions] = useState<LoyaltyTransaction[]>([]);
  const [customerLoyalties, setCustomerLoyalties] = useState<CustomerLoyalty[]>([]);

  useEffect(() => {
    loadData();
  }, []);

  const loadData = () => {
    setTransactions(loyaltyStorage.getTransactions());
    setCustomerLoyalties(loyaltyStorage.getAllCustomerLoyalties());
  };

  return (
    <div className="container mx-auto py-6 space-y-6">
      <div>
        <h1 className="text-3xl font-bold">Loyalty Program</h1>
        <p className="text-muted-foreground">Manage customer rewards and loyalty tiers</p>
      </div>

      <LoyaltyStats 
        transactions={transactions}
        customerLoyalties={customerLoyalties}
      />

      <Tabs defaultValue="customers" className="space-y-4">
        <TabsList>
          <TabsTrigger value="customers">Customers</TabsTrigger>
          <TabsTrigger value="transactions">Transactions</TabsTrigger>
          <TabsTrigger value="tiers">Tiers</TabsTrigger>
        </TabsList>

        <TabsContent value="customers">
          <Card>
            <CardHeader>
              <CardTitle>Customer Loyalty Status</CardTitle>
            </CardHeader>
            <CardContent>
              <CustomerLoyaltyTable 
                customerLoyalties={customerLoyalties}
                onUpdate={loadData}
              />
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="transactions">
          <Card>
            <CardHeader>
              <CardTitle>Loyalty Transactions</CardTitle>
            </CardHeader>
            <CardContent>
              <LoyaltyTransactionsTable transactions={transactions} />
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="tiers">
          <Card>
            <CardHeader>
              <CardTitle>Loyalty Tiers</CardTitle>
            </CardHeader>
            <CardContent>
              <LoyaltyTiersTable />
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
}
