import { CollectionsReport } from "./CollectionsReport";
import { useReportParams } from "./ReportFilters";
import { SupplierReport } from "./SupplierReport";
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
  const { params, set } = useReportParams();
  const activeTab = params.get("tab") || "sales";
  const setActiveTab = (value: string) => set("tab", value);

  return (
    <Tabs value={activeTab} onValueChange={setActiveTab} className="space-y-6">
      <TabsList className="grid w-full grid-cols-2 lg:grid-cols-3 xl:grid-cols-9 h-auto gap-2">
        <TabsTrigger value="sales" className="gap-2 py-3">
          <BarChart3 className="h-4 w-4" />
          <span className="">Sales</span>
        </TabsTrigger>
        <TabsTrigger value="inventory" className="gap-2 py-3">
          <Package className="h-4 w-4" />
          <span className="">Inventory</span>
        </TabsTrigger>
        <TabsTrigger value="customers" className="gap-2 py-3">
          <Users className="h-4 w-4" />
          <span className="">Customers</span>
        </TabsTrigger>
        <TabsTrigger value="loyalty" className="gap-2 py-3">
          <Award className="h-4 w-4" />
          <span className="">Loyalty</span>
        </TabsTrigger>
        <TabsTrigger value="expenses" className="gap-2 py-3">
          <Receipt className="h-4 w-4" />
          <span className="">Expenses</span>
        </TabsTrigger>
        <TabsTrigger value="locations" className="gap-2 py-3">
          <MapPin className="h-4 w-4" />
          <span className="">Locations</span>
        </TabsTrigger>
        <TabsTrigger value="profit" className="gap-2 py-3">
          <TrendingUp className="h-4 w-4 shrink-0" />
          <span>Profit & Loss</span>
        </TabsTrigger>
        <TabsTrigger value="collections" className="gap-2 py-3"><Receipt className="h-4 w-4" /><span>Collections</span></TabsTrigger>
        <TabsTrigger value="suppliers" className="gap-2 py-3"><Users className="h-4 w-4" /><span>Suppliers</span></TabsTrigger>
      </TabsList>

      <TabsContent value="suppliers"><SupplierReport /></TabsContent>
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
