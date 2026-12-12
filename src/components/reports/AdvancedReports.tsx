import { CollectionsReport } from "./CollectionsReport";
import { useState } from "react";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { BarChart3, Users, Package, TrendingUp, Award, Receipt, MapPin } from "lucide-react";
import { SalesReports } from "./SalesReports";
import { InventoryReport } from "./InventoryReport";
import { CustomerReport } from "./CustomerReport";
import { LoyaltyReport } from "./LoyaltyReport";
import { ExpenseReport } from "./ExpenseReport";
import { ProfitLossReport } from "./ProfitLossReport";
import { LocationReport } from "./LocationReport";

export function AdvancedReports() {
  const [activeTab, setActiveTab] = useState("sales");

  return (
    <Tabs value={activeTab} onValueChange={setActiveTab} className="space-y-6">
      <TabsList className="grid w-full grid-cols-2 lg:grid-cols-8 h-auto gap-2">
        <TabsTrigger value="sales" className="gap-2 py-3">
          <BarChart3 className="h-4 w-4" />
          <span className="hidden sm:inline">Sales</span>
        </TabsTrigger>
        <TabsTrigger value="inventory" className="gap-2 py-3">
          <Package className="h-4 w-4" />
          <span className="hidden sm:inline">Inventory</span>
        </TabsTrigger>
        <TabsTrigger value="customers" className="gap-2 py-3">
          <Users className="h-4 w-4" />
          <span className="hidden sm:inline">Customers</span>
        </TabsTrigger>
        <TabsTrigger value="loyalty" className="gap-2 py-3">
          <Award className="h-4 w-4" />
          <span className="hidden sm:inline">Loyalty</span>
        </TabsTrigger>
        <TabsTrigger value="expenses" className="gap-2 py-3">
          <Receipt className="h-4 w-4" />
          <span className="hidden sm:inline">Expenses</span>
        </TabsTrigger>
        <TabsTrigger value="locations" className="gap-2 py-3">
          <MapPin className="h-4 w-4" />
          <span className="hidden sm:inline">Locations</span>
        </TabsTrigger>
        <TabsTrigger value="profit" className="gap-2 py-3">
          <TrendingUp className="h-4 w-4 shrink-0" />
          <span>Profit & Loss</span>
        </TabsTrigger>
        <TabsTrigger value="collections" className="gap-2 py-3"><Receipt className="h-4 w-4" /><span>Collections</span></TabsTrigger>
      </TabsList>

      <TabsContent value="collections"><CollectionsReport /></TabsContent>
      <TabsContent value="profit"><ProfitLossReport /></TabsContent>

      <TabsContent value="sales" className="space-y-4">
        <SalesReports />
      </TabsContent>

      <TabsContent value="inventory" className="space-y-4">
        <InventoryReport />
      </TabsContent>

      <TabsContent value="customers" className="space-y-4">
        <CustomerReport />
      </TabsContent>

      <TabsContent value="loyalty" className="space-y-4">
        <LoyaltyReport />
      </TabsContent>

      <TabsContent value="expenses" className="space-y-4">
        <ExpenseReport />
      </TabsContent>

      <TabsContent value="locations" className="space-y-4">
        <LocationReport />
      </TabsContent>
    </Tabs>
  );
}
