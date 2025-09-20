import { useState, useEffect } from "react";
import { Plus, Search, Filter } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { supplierStorage } from "@/lib/storage";
import { subscribeToWebSocket } from "@/lib/websocket";
import { Supplier, WebSocketMessage } from "@/types";
import { useToast } from "@/hooks/use-toast";

export default function Suppliers() {
  const [suppliers, setSuppliers] = useState<Supplier[]>([]);
  const [searchTerm, setSearchTerm] = useState("");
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

  // Filter suppliers
  const filteredSuppliers = suppliers.filter(supplier =>
    supplier.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
    supplier.email.toLowerCase().includes(searchTerm.toLowerCase()) ||
    supplier.country.toLowerCase().includes(searchTerm.toLowerCase())
  );

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold">Suppliers</h1>
          <p className="text-muted-foreground">Manage your supplier relationships</p>
        </div>
        <Button variant="business" className="flex items-center gap-2">
          <Plus className="w-4 h-4" />
          Add Supplier
        </Button>
      </div>

      {/* Search and Filters */}
      <div className="flex gap-4">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-muted-foreground w-4 h-4" />
          <Input
            placeholder="Search suppliers..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="pl-10"
          />
        </div>
        <Button variant="outline" className="flex items-center gap-2">
          <Filter className="w-4 h-4" />
          Filters
        </Button>
      </div>

      {/* Suppliers Grid */}
      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
        {filteredSuppliers.map((supplier) => (
          <Card key={supplier.id} className="hover:shadow-lg transition-shadow">
            <CardHeader>
              <CardTitle className="flex items-center justify-between">
                <span>{supplier.name}</span>
                <div className={`w-2 h-2 rounded-full ${supplier.isActive ? 'bg-success' : 'bg-muted'}`} />
              </CardTitle>
              <CardDescription>{supplier.email}</CardDescription>
            </CardHeader>
            <CardContent>
              <div className="space-y-2 text-sm">
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Country:</span>
                  <span>{supplier.country}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Currency:</span>
                  <span>{supplier.currency}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Payment:</span>
                  <span className="capitalize">{supplier.paymentMethod}</span>
                </div>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>

      {/* Empty State */}
      {filteredSuppliers.length === 0 && (
        <Card className="p-8 text-center">
          <CardContent>
            <p className="text-muted-foreground mb-4">
              {searchTerm ? "No suppliers match your search." : "No suppliers added yet."}
            </p>
            <Button variant="business">
              <Plus className="w-4 h-4 mr-2" />
              Add Your First Supplier
            </Button>
          </CardContent>
        </Card>
      )}
    </div>
  );
}