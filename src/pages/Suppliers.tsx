import { useState, useEffect } from "react";
import { Plus, Search, Filter, X, Download } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent } from "@/components/ui/card";
import { exportSuppliers } from "@/lib/export";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import { Switch } from "@/components/ui/switch";
import { Label } from "@/components/ui/label";
import { supplierStorage } from "@/lib/storage";
import { subscribeToWebSocket } from "@/lib/websocket";
import { Supplier, WebSocketMessage } from "@/types";
import { useToast } from "@/hooks/use-toast";
import { AddSupplierForm } from "@/components/suppliers/AddSupplierForm";
import { SuppliersTable } from "@/components/suppliers/SuppliersTable";

export default function Suppliers() {
  const [suppliers, setSuppliers] = useState<Supplier[]>([]);
  const [searchTerm, setSearchTerm] = useState("");
  const [countryFilter, setCountryFilter] = useState<string>("all");
  const [currencyFilter, setCurrencyFilter] = useState<string>("all");
  const [paymentMethodFilter, setPaymentMethodFilter] = useState<string>("all");
  const [showActiveOnly, setShowActiveOnly] = useState(false);
  const [isAddFormOpen, setIsAddFormOpen] = useState(false);
  const { toast } = useToast();

  // Load suppliers
  const loadSuppliers = () => {
    setSuppliers(supplierStorage.getAll());
  };

  useEffect(() => {
    loadSuppliers();

    // Subscribe to supplier updates via WebSocket
    const handleSupplierUpdate = (message: WebSocketMessage) => {
      if (message.type === 'SUPPLIER_UPDATE') {
        loadSuppliers();
        toast({
          title: "Suppliers Updated",
          description: "Supplier list has been refreshed from server.",
        });
      }
    };

    subscribeToWebSocket('SUPPLIER_UPDATE', handleSupplierUpdate);
  }, [toast]);

  // Get unique filter options
  const uniqueCountries = [...new Set(suppliers.map(s => s.country))].sort();
  const uniqueCurrencies = [...new Set(suppliers.map(s => s.currency))].sort();
  const uniquePaymentMethods = [...new Set(suppliers.map(s => s.paymentMethod))].sort();

  // Filter suppliers
  const filteredSuppliers = suppliers.filter(supplier => {
    const matchesSearch = 
      supplier.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
      supplier.email.toLowerCase().includes(searchTerm.toLowerCase()) ||
      supplier.country.toLowerCase().includes(searchTerm.toLowerCase());
      
    const matchesCountry = countryFilter === "all" || supplier.country === countryFilter;
    const matchesCurrency = currencyFilter === "all" || supplier.currency === currencyFilter;
    const matchesPaymentMethod = paymentMethodFilter === "all" || supplier.paymentMethod === paymentMethodFilter;
    const matchesActiveFilter = !showActiveOnly || supplier.isActive;
    
    return matchesSearch && matchesCountry && matchesCurrency && matchesPaymentMethod && matchesActiveFilter;
  });

  // Clear all filters
  const clearAllFilters = () => {
    setSearchTerm("");
    setCountryFilter("all");
    setCurrencyFilter("all");
    setPaymentMethodFilter("all");
    setShowActiveOnly(false);
  };

  const hasActiveFilters = searchTerm || countryFilter !== "all" || currencyFilter !== "all" || paymentMethodFilter !== "all" || showActiveOnly;

  const handleExport = () => {
    const success = exportSuppliers(filteredSuppliers);
    if (success) {
      toast({
        title: "Export Successful",
        description: `Exported ${filteredSuppliers.length} suppliers to CSV`,
      });
    } else {
      toast({
        title: "Export Failed",
        description: "Unable to export suppliers data",
        variant: "destructive",
      });
    }
  };

  return (
    <div className="space-y-6 bg-gradient-suppliers p-6 rounded-xl backdrop-blur-sm">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold">Suppliers</h1>
          <p className="text-muted-foreground">Manage your supplier relationships</p>
        </div>
        <div className="flex gap-2">
          <Button 
            variant="outline" 
            className="flex items-center gap-2 bg-background/50 backdrop-blur-sm"
            onClick={handleExport}
            disabled={filteredSuppliers.length === 0}
          >
            <Download className="w-4 h-4" />
            Export CSV
          </Button>
          <Button 
            variant="business" 
            className="flex items-center gap-2 shadow-info"
            onClick={() => setIsAddFormOpen(true)}
          >
            <Plus className="w-4 h-4" />
            Add Supplier
          </Button>
        </div>
      </div>

      {/* Search and Filters */}
      <div className="space-y-4">
        <div className="flex flex-col sm:flex-row gap-4">
          <div className="relative flex-1">
            <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-muted-foreground w-4 h-4" />
            <Input
              placeholder="Search suppliers..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="pl-10 bg-background/50 backdrop-blur-sm"
            />
          </div>
          
          {hasActiveFilters && (
            <Button 
              variant="outline" 
              onClick={clearAllFilters}
              className="flex items-center gap-2 bg-background/50 backdrop-blur-sm"
            >
              <X className="w-4 h-4" />
              Clear Filters
            </Button>
          )}
        </div>

        {/* Filter Controls */}
        <Card className="p-4 bg-card/80 backdrop-blur-sm border-border/50">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 xl:grid-cols-5 gap-4">
            {/* Country Filter */}
            <div className="space-y-2">
              <Label className="text-sm font-medium">Country</Label>
              <Select value={countryFilter} onValueChange={setCountryFilter}>
                <SelectTrigger>
                  <SelectValue placeholder="All countries" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All countries</SelectItem>
                  {uniqueCountries.map((country) => (
                    <SelectItem key={country} value={country}>
                      {country}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            {/* Currency Filter */}
            <div className="space-y-2">
              <Label className="text-sm font-medium">Currency</Label>
              <Select value={currencyFilter} onValueChange={setCurrencyFilter}>
                <SelectTrigger>
                  <SelectValue placeholder="All currencies" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All currencies</SelectItem>
                  {uniqueCurrencies.map((currency) => (
                    <SelectItem key={currency} value={currency}>
                      {currency}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            {/* Payment Method Filter */}
            <div className="space-y-2">
              <Label className="text-sm font-medium">Payment Method</Label>
              <Select value={paymentMethodFilter} onValueChange={setPaymentMethodFilter}>
                <SelectTrigger>
                  <SelectValue placeholder="All methods" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All methods</SelectItem>
                  {uniquePaymentMethods.map((method) => (
                    <SelectItem key={method} value={method}>
                      {method.charAt(0).toUpperCase() + method.slice(1)}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            {/* Active Only Filter */}
            <div className="flex items-center space-x-2">
              <Switch
                id="active-only"
                checked={showActiveOnly}
                onCheckedChange={setShowActiveOnly}
              />
              <Label htmlFor="active-only" className="text-sm font-medium">
                Active only
              </Label>
            </div>

            {/* Results Count */}
            <div className="flex items-center">
              <Badge variant="secondary" className="text-sm">
                {filteredSuppliers.length} of {suppliers.length} suppliers
              </Badge>
            </div>
          </div>
        </Card>
      </div>

      {/* Suppliers Table/Cards */}
      {filteredSuppliers.length > 0 ? (
        <SuppliersTable 
          suppliers={filteredSuppliers} 
          onSupplierUpdate={loadSuppliers}
        />
      ) : null}

      {/* Empty State */}
      {filteredSuppliers.length === 0 && (
        <Card className="p-8 text-center bg-card/80 backdrop-blur-sm border-border/50">
          <CardContent>
            <p className="text-muted-foreground mb-4">
              {searchTerm ? "No suppliers match your search." : "No suppliers added yet."}
            </p>
            <Button variant="business" onClick={() => setIsAddFormOpen(true)}>
              <Plus className="w-4 h-4 mr-2" />
              Add Your First Supplier
            </Button>
          </CardContent>
        </Card>
      )}

      {/* Add Supplier Form Modal */}
      <AddSupplierForm
        open={isAddFormOpen}
        onOpenChange={setIsAddFormOpen}
        onSupplierSaved={loadSuppliers}
      />
    </div>
  );
}