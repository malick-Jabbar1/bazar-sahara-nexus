import { Toaster } from "@/components/ui/toaster";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter, Routes, Route } from "react-router-dom";
import { ThemeProvider } from "next-themes";
import { AppLayout } from "./components/layout/AppLayout";
import Dashboard from "./pages/Dashboard";
import Suppliers from "./pages/Suppliers";
import Products from "./pages/Products";
import Sales from "./pages/Sales";
import Customers from "./pages/Customers";
import Returns from "./pages/Returns";
import StockAdjustments from "./pages/StockAdjustments";
import PurchaseOrders from "./pages/PurchaseOrders";
import Expenses from "./pages/Expenses";
import Coupons from "./pages/Coupons";
import Employees from "./pages/Employees";
import InventoryAlerts from "./pages/InventoryAlerts";
import Loyalty from "./pages/Loyalty";
import Locations from "./pages/Locations";
import Reports from "./pages/Reports";
import Settings from "./pages/Settings";
import CustomerPortal from "./pages/CustomerPortal";
import NotFound from "./pages/NotFound";
import { initializeStorage, supplierStorage, productStorage, customerStorage } from "./lib/storage";
import { Supplier, Product, Customer } from "./types";

const queryClient = new QueryClient();

// Initialize storage and sample data on app start
initializeStorage();

// Initialize with sample data if localStorage is empty
const initializeSampleData = () => {
  const existingSuppliers = supplierStorage.getAll();
  const existingProducts = productStorage.getAll();
  const existingCustomers = customerStorage.getAll();
  
  if (existingSuppliers.length === 0) {
    const sampleSuppliers: Omit<Supplier, 'id' | 'createdAt' | 'updatedAt'>[] = [
      {
        name: 'Global Electronics Co.',
        email: 'contact@globalelectronics.com',
        phone: '+1-555-0123',
        country: 'United States',
        currency: 'USD',
        paymentMethod: 'bank',
        isActive: true,
      },
      {
        name: 'Tech Solutions Ltd.',
        email: 'sales@techsolutions.co.uk',
        phone: '+44-20-7123-4567',
        country: 'United Kingdom',
        currency: 'GBP',
        paymentMethod: 'credit',
        isActive: true,
      },
      {
        name: 'Asia Pacific Imports',
        email: 'info@apimports.com.au',
        phone: '+61-2-9876-5432',
        country: 'Australia',
        currency: 'AUD',
        paymentMethod: 'mobile',
        isActive: false,
      },
    ];

    sampleSuppliers.forEach(supplier => {
      supplierStorage.add(supplier);
    });
  }

  if (existingProducts.length === 0) {
    const sampleProducts: Omit<Product, 'id' | 'createdAt' | 'updatedAt'>[] = [
      {
        name: 'Consultation Fee',
        description: 'Medical consultation service fee',
        category: 'Services',
        price: 500.00,
        cost: 0,
        sku: 'CF-001',
        barcode: '1234567890123',
        stock: 9999,
        minStock: 0,
        unit: 'service',
        isActive: true,
      },
      {
        name: 'USG Fee',
        description: 'Ultrasound scan service fee',
        category: 'Services',
        price: 500.00,
        cost: 0,
        sku: 'USG-002',
        barcode: '1234567890124',
        stock: 9999,
        minStock: 0,
        unit: 'service',
        isActive: true,
      },
      {
        name: 'Notebook A4',
        description: 'Premium quality A4 notebook, 200 pages',
        category: 'Stationery',
        price: 8.99,
        cost: 3.00,
        sku: 'NB-003',
        stock: 5,
        minStock: 15,
        unit: 'piece',
        isActive: true,
      },
      {
        name: 'Others',
        description: 'Other medical services and fees',
        category: 'Services',
        price: 500.00,
        cost: 0,
        sku: 'OTH-004',
        stock: 9999,
        minStock: 0,
        unit: 'service',
        isActive: true,
      },
      {
        name: 'Coffee Beans',
        description: 'Premium Arabica coffee beans, 1kg bag',
        category: 'Food & Beverage',
        price: 24.99,
        cost: 12.00,
        sku: 'CB-005',
        stock: 60,
        minStock: 10,
        unit: 'kg',
        isActive: true,
      },
    ];

    sampleProducts.forEach(product => {
      productStorage.add(product);
    });
  }

  if (existingCustomers.length === 0) {
    const sampleCustomers: Omit<Customer, 'id' | 'totalOrders' | 'totalSpent' | 'createdAt' | 'updatedAt'>[] = [
      {
        name: 'Abdul Jabbar Malick',
        email: 'abdul.jabbar@email.com',
        phone: '+92-300-0001',
        address: '123 Main St',
        city: 'Karachi',
        country: 'Pakistan',
      },
      {
        name: 'Munam Jabbar',
        email: 'munam.jabbar@example.com',
        phone: '+92-300-0002',
        city: 'Lahore',
        country: 'Pakistan',
      },
      {
        name: 'Sarmad Jabbar',
        email: 'sarmad.jabbar@mail.com',
        phone: '+92-300-0003',
        address: '45 Model Town',
        city: 'Islamabad',
        country: 'Pakistan',
      },
    ];

    sampleCustomers.forEach(customer => {
      customerStorage.add(customer);
    });
  }
};

initializeSampleData();

const App = () => (
  <QueryClientProvider client={queryClient}>
    <ThemeProvider attribute="class" defaultTheme="dark" enableSystem={false}>
      <TooltipProvider>
        <Toaster />
        <Sonner />
        <BrowserRouter>
          <Routes>
            {/* Customer Portal - No AppLayout */}
            <Route path="/portal/:customerId" element={<CustomerPortal />} />
            
            {/* Main App Routes */}
            <Route path="/*" element={
              <AppLayout>
                <Routes>
                  <Route path="/" element={<Dashboard />} />
                  <Route path="/suppliers" element={<Suppliers />} />
                  <Route path="/products" element={<Products />} />
                  <Route path="/sales" element={<Sales />} />
                  <Route path="/customers" element={<Customers />} />
                  <Route path="/returns" element={<Returns />} />
                  <Route path="/stock-adjustments" element={<StockAdjustments />} />
                  <Route path="/purchase-orders" element={<PurchaseOrders />} />
                  <Route path="/expenses" element={<Expenses />} />
                  <Route path="/coupons" element={<Coupons />} />
                  <Route path="/employees" element={<Employees />} />
                  <Route path="/inventory-alerts" element={<InventoryAlerts />} />
                  <Route path="/loyalty" element={<Loyalty />} />
                  <Route path="/locations" element={<Locations />} />
                  <Route path="/reports" element={<Reports />} />
                  <Route path="/settings" element={<Settings />} />
                  <Route path="*" element={<NotFound />} />
                </Routes>
              </AppLayout>
            } />
          </Routes>
        </BrowserRouter>
      </TooltipProvider>
    </ThemeProvider>
  </QueryClientProvider>
);

export default App;
