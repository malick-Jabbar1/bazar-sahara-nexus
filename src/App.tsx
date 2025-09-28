import { Toaster } from "@/components/ui/toaster";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter, Routes, Route } from "react-router-dom";
import { AppLayout } from "./components/layout/AppLayout";
import Dashboard from "./pages/Dashboard";
import Suppliers from "./pages/Suppliers";
import Products from "./pages/Products";
import Sales from "./pages/Sales";
import Reports from "./pages/Reports";
import Settings from "./pages/Settings";
import NotFound from "./pages/NotFound";
import { initializeStorage, supplierStorage } from "./lib/storage";
import { Supplier } from "./types";

const queryClient = new QueryClient();

// Initialize storage and sample data on app start
initializeStorage();

// Initialize with sample data if localStorage is empty
const initializeSampleData = () => {
  const existingSuppliers = supplierStorage.getAll();
  
  if (existingSuppliers.length === 0) {
    const sampleSuppliers: Supplier[] = [
      {
        id: 'supplier_1',
        name: 'Global Electronics Co.',
        email: 'contact@globalelectronics.com',
        phone: '+1-555-0123',
        country: 'United States',
        currency: 'USD',
        paymentMethod: 'bank',
        isActive: true,
        createdAt: new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString(),
        updatedAt: new Date(Date.now() - 5 * 24 * 60 * 60 * 1000).toISOString(),
      },
      {
        id: 'supplier_2',
        name: 'Tech Solutions Ltd.',
        email: 'sales@techsolutions.co.uk',
        phone: '+44-20-7123-4567',
        country: 'United Kingdom',
        currency: 'GBP',
        paymentMethod: 'credit',
        isActive: true,
        createdAt: new Date(Date.now() - 25 * 24 * 60 * 60 * 1000).toISOString(),
        updatedAt: new Date(Date.now() - 2 * 24 * 60 * 60 * 1000).toISOString(),
      },
      {
        id: 'supplier_3',
        name: 'Asia Pacific Imports',
        email: 'info@apimports.com.au',
        phone: '+61-2-9876-5432',
        country: 'Australia',
        currency: 'AUD',
        paymentMethod: 'mobile',
        isActive: false,
        createdAt: new Date(Date.now() - 20 * 24 * 60 * 60 * 1000).toISOString(),
        updatedAt: new Date(Date.now() - 1 * 24 * 60 * 60 * 1000).toISOString(),
      },
      {
        id: 'supplier_4',
        name: 'European Suppliers Inc.',
        email: 'contact@eurosupp.de',
        phone: '+49-30-12345678',
        country: 'Germany',
        currency: 'EUR',
        paymentMethod: 'bank',
        isActive: true,
        createdAt: new Date(Date.now() - 15 * 24 * 60 * 60 * 1000).toISOString(),
        updatedAt: new Date(Date.now() - 1 * 24 * 60 * 60 * 1000).toISOString(),
      },
      {
        id: 'supplier_5',
        name: 'Local Cash Supplier',
        email: 'local@cashsupplier.com',
        phone: '+1-555-9876',
        country: 'Canada',
        currency: 'CAD',
        paymentMethod: 'cash',
        isActive: true,
        createdAt: new Date(Date.now() - 10 * 24 * 60 * 60 * 1000).toISOString(),
        updatedAt: new Date().toISOString(),
      },
    ];

    // Add sample suppliers to storage
    sampleSuppliers.forEach(supplier => {
      supplierStorage.add(supplier);
    });
  }
};

initializeSampleData();

const App = () => (
  <QueryClientProvider client={queryClient}>
    <TooltipProvider>
      <Toaster />
      <Sonner />
      <BrowserRouter>
        <AppLayout>
          <Routes>
            <Route path="/" element={<Dashboard />} />
            <Route path="/suppliers" element={<Suppliers />} />
            <Route path="/sales" element={<Sales />} />
            <Route path="/products" element={<Products />} />
            <Route path="/reports" element={<Reports />} />
            <Route path="/settings" element={<Settings />} />
            <Route path="*" element={<NotFound />} />
          </Routes>
        </AppLayout>
      </BrowserRouter>
    </TooltipProvider>
  </QueryClientProvider>
);

export default App;
