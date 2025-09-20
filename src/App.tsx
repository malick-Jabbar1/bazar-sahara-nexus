import { Toaster } from "@/components/ui/toaster";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter, Routes, Route } from "react-router-dom";
import { AppLayout } from "./components/layout/AppLayout";
import Dashboard from "./pages/Dashboard";
import Suppliers from "./pages/Suppliers";
import NotFound from "./pages/NotFound";
import { initializeStorage } from "./lib/storage";

const queryClient = new QueryClient();

// Initialize storage on app start
initializeStorage();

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
            <Route path="/sales" element={<div>Sales Page Coming Soon</div>} />
            <Route path="/products" element={<div>Products Page Coming Soon</div>} />
            <Route path="/reports" element={<div>Reports Page Coming Soon</div>} />
            <Route path="/settings" element={<div>Settings Page Coming Soon</div>} />
            <Route path="*" element={<NotFound />} />
          </Routes>
        </AppLayout>
      </BrowserRouter>
    </TooltipProvider>
  </QueryClientProvider>
);

export default App;
