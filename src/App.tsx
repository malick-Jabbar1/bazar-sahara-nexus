import { useEffect, useState } from "react";
import { Toaster } from "@/components/ui/toaster";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";
import { ThemeProvider } from "next-themes";
import { AppLayout } from "./components/layout/AppLayout";
import { useAuth } from "./hooks/useAuth";
import { initializeStorage } from "./lib/storage";
import Dashboard from "./pages/Dashboard";
import Suppliers from "./pages/Suppliers";
import SupplierPayables from "./pages/SupplierPayables";
import Products from "./pages/Products";
import GenerateBarcode from "./pages/GenerateBarcode";
import CameraPackCounter from "./pages/CameraPackCounter";
import Sales from "./pages/Sales";
import Customers from "./pages/Customers";
import ReceivableAmount from "./pages/ReceivableAmount";
import Returns from "./pages/Returns";
import StockAdjustments from "./pages/StockAdjustments";
import PurchaseOrders from "./pages/PurchaseOrders";
import Expenses from "./pages/Expenses";
import ShiftClose from "./pages/ShiftClose";
import Coupons from "./pages/Coupons";
import Employees from "./pages/Employees";
import InventoryAlerts from "./pages/InventoryAlerts";
import Loyalty from "./pages/Loyalty";
import Locations from "./pages/Locations";
import Reports from "./pages/Reports";
import Settings from "./pages/Settings";
import AdminPanel from "./pages/AdminPanel";
import SuperAdmin from "./pages/SuperAdmin";
import { useStore } from "./hooks/useStore";
import { StoreWorkspaceGate } from "./components/store/StoreWorkspaceGate";
import { StoreLockScreen } from "./components/store/StoreLockScreen";
import ConvergenceRuns from "./pages/ConvergenceRuns";
import Contact from "./pages/Contact";
import Profile from "./pages/Profile";
import CustomerPortal from "./pages/CustomerPortal";
import Auth from "./pages/Auth";
import ResetPassword from "./pages/ResetPassword";
import NotFound from "./pages/NotFound";
import Index from "./pages/Index";
import RegisterStore from "./pages/RegisterStore";
import SoftwareMarketplace from "./pages/SoftwareMarketplace";
import SoftwarePurchases from "./pages/SoftwarePurchases";
import { SoftwareLayout } from "./components/platform/SoftwareLayout";
import { Loader2 } from "lucide-react";
import { canAccessRoute } from "./lib/roleAccess";
import { supabase } from "./integrations/supabase/client";
import { PasswordChangeForm } from "./components/auth/PasswordChangeForm";

const queryClient = new QueryClient();

// Initialize storage (no sample data)


function RoleGate({ path, children }: { path: string; children: React.ReactNode }) {
  const { role, loading } = useAuth();
  if (loading) {
    return (
      <div className="min-h-[40vh] flex items-center justify-center">
        <Loader2 className="h-6 w-6 animate-spin text-primary" />
      </div>
    );
  }
  if (!canAccessRoute(role, path)) return <Navigate to="/" replace />;
  return <>{children}</>;
}

function AuthenticatedApp() {
  const { user, loading } = useAuth();

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
      </div>
    );
  }

  if (!user) {
    return <Index />;
  }

  return (
    <FirstLoginPasswordGate>
    <StoreLicenseGate>
    <StoreWorkspaceGate>
    <AppLayout>
      <Routes>
        <Route path="/" element={<Dashboard />} />
        <Route path="/supplier-payable" element={<RoleGate path="/supplier-payable"><SupplierPayables /></RoleGate>} />
        <Route path="/suppliers" element={<RoleGate path="/suppliers"><Suppliers /></RoleGate>} />
        <Route path="/products" element={<RoleGate path="/products"><Products /></RoleGate>} />
        <Route path="/camera-pack-counter" element={<RoleGate path="/camera-pack-counter"><CameraPackCounter /></RoleGate>} />
        <Route path="/generate-barcode" element={<RoleGate path="/generate-barcode"><GenerateBarcode /></RoleGate>} />
        <Route path="/sales" element={<RoleGate path="/sales"><Sales /></RoleGate>} />
        <Route path="/customers" element={<RoleGate path="/customers"><Customers /></RoleGate>} />
        <Route path="/receivable-amount" element={<RoleGate path="/receivable-amount"><ReceivableAmount /></RoleGate>} />
        <Route path="/returns" element={<RoleGate path="/returns"><Returns /></RoleGate>} />
        <Route path="/stock-adjustments" element={<RoleGate path="/stock-adjustments"><StockAdjustments /></RoleGate>} />
        <Route path="/purchase-orders" element={<RoleGate path="/purchase-orders"><PurchaseOrders /></RoleGate>} />
        <Route path="/shift-close" element={<RoleGate path="/shift-close"><ShiftClose /></RoleGate>} />
        <Route path="/expenses" element={<RoleGate path="/expenses"><Expenses /></RoleGate>} />
        <Route path="/coupons" element={<RoleGate path="/coupons"><Coupons /></RoleGate>} />
        <Route path="/employees" element={<RoleGate path="/employees"><Employees /></RoleGate>} />
        <Route path="/inventory-alerts" element={<RoleGate path="/inventory-alerts"><InventoryAlerts /></RoleGate>} />
        <Route path="/loyalty" element={<RoleGate path="/loyalty"><Loyalty /></RoleGate>} />
        <Route path="/locations" element={<RoleGate path="/locations"><Locations /></RoleGate>} />
        <Route path="/reports" element={<RoleGate path="/reports"><Reports /></RoleGate>} />
        <Route path="/settings" element={<Settings />} />
        <Route path="/profile" element={<Profile />} />
        <Route path="/contact" element={<Contact />} />
        <Route path="/super-admin" element={<SuperAdminGate><SuperAdmin /></SuperAdminGate>} />
        <Route path="/admin" element={<RoleGate path="/admin"><AdminPanel /></RoleGate>} />
        <Route path="/admin/convergence" element={<RoleGate path="/admin"><ConvergenceRuns /></RoleGate>} />
        <Route path="*" element={<NotFound />} />
      </Routes>
    </AppLayout>
    </StoreWorkspaceGate>
    </StoreLicenseGate>
    </FirstLoginPasswordGate>
  );
}

function StoreLicenseGate({ children }: { children: React.ReactNode }) {
  const { verdict, loading } = useStore();
  if (loading) return <div className="min-h-svh flex items-center justify-center bg-background"><Loader2 className="h-8 w-8 animate-spin text-primary" /></div>;
  if (verdict?.locked) return <StoreLockScreen verdict={verdict} />;
  return <>{children}</>;
}

function SuperAdminGate({ children }: { children: React.ReactNode }) {
  const { isPlatformAdmin, loading } = useStore();
  if (loading) return <div className="min-h-[40vh] flex items-center justify-center"><Loader2 className="h-6 w-6 animate-spin text-primary" /></div>;
  if (!isPlatformAdmin) return <Navigate to="/" replace />;
  return <>{children}</>;
}

function FirstLoginPasswordGate({ children }: { children: React.ReactNode }) {
  const { user } = useAuth();
  const [checking, setChecking] = useState(true);
  const [required, setRequired] = useState(false);

  useEffect(() => {
    let active = true;
    if (!user) {
      setChecking(false);
      setRequired(false);
      return () => { active = false; };
    }
    setChecking(true);
    supabase.from("profiles").select("must_change_password").eq("user_id", user.id).maybeSingle().then(({ data, error }) => {
      if (!active) return;
      setRequired(!error && data?.must_change_password === true);
      setChecking(false);
    });
    return () => { active = false; };
  }, [user]);

  if (checking) {
    return <div className="min-h-svh flex items-center justify-center bg-background"><Loader2 className="h-8 w-8 animate-spin text-primary" /></div>;
  }
  if (required) {
    return (
      <div className="min-h-svh flex items-center justify-center bg-gradient-hero p-4">
        <div className="w-full max-w-xl space-y-4">
          <div className="text-center">
            <h1 className="font-display text-2xl font-bold">Pioneer Business Empire</h1>
            <p className="text-sm text-muted-foreground">Powered by Pioneer Digital Solutions</p>
          </div>
          <PasswordChangeForm required />
        </div>
      </div>
    );
  }
  return <>{children}</>;
}

function UnauthenticatedRoute() {
  const { user, loading } = useAuth();

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
      </div>
    );
  }

  if (user) {
    return <Navigate to="/" replace />;
  }

  return <Auth />;
}

const App = () => (
  <QueryClientProvider client={queryClient}>
    <ThemeProvider attribute="class" defaultTheme="dark" enableSystem={false}>
      <TooltipProvider>
        <Toaster />
        <Sonner />
        <BrowserRouter>
          <Routes>
            <Route path="/auth" element={<UnauthenticatedRoute />} />
            <Route path="/welcome" element={<Index />} />
            <Route path="/register" element={<RegisterStore />} />
            <Route path="/software" element={<SoftwareLayout />}><Route index element={<SoftwareMarketplace />} /><Route path="purchases" element={<SoftwarePurchases />} /></Route>
            <Route path="/support" element={<Contact />} />
            <Route path="/reset-password" element={<ResetPassword />} />
            <Route path="/portal/:customerId" element={<CustomerPortal />} />
            <Route path="/*" element={<AuthenticatedApp />} />
          </Routes>
        </BrowserRouter>
      </TooltipProvider>
    </ThemeProvider>
  </QueryClientProvider>
);

export default App;
