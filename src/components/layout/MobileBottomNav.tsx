import { useState } from "react";
import { Link, useLocation } from "react-router-dom";
import {
  Award, BarChart3, Bell, ClipboardList, FileText, LayoutDashboard, MapPin, Mic,
  Package, Receipt, RotateCcw, Settings, Shield, ShoppingCart, Ticket, UserCircle,
  UserCog, Users, MoreHorizontal, Wallet, Barcode,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { useAuth } from "@/hooks/useAuth";
import { getMenuItems, isAdminPanelUser } from "@/lib/roleAccess";
import { useStore, useStoreBrand } from "@/hooks/useStore";
import { moduleEnabled } from "@/lib/storeBrand";
import { Crown, Calculator } from "lucide-react";
import { cn } from "@/lib/utils";

const icons: Record<string, typeof LayoutDashboard> = {
  "/": LayoutDashboard,
  "/suppliers": Users,
  "/supplier-payable": Wallet,
  "/products": Package,
  "/generate-barcode": Barcode,
  "/camera-pack-counter": Barcode,
  "/sales": ShoppingCart,
  "/shift-close": Calculator,
  "/customers": UserCircle,
  "/receivable-amount": Wallet,
  "/returns": RotateCcw,
  "/stock-adjustments": ClipboardList,
  "/purchase-orders": FileText,
  "/expenses": Receipt,
  "/coupons": Ticket,
  "/employees": UserCog,
  "/inventory-alerts": Bell,
  "/loyalty": Award,
  "/locations": MapPin,
  "/reports": BarChart3,
  "/settings": Settings,
};

type QuickTab = { key: string; label: string; path: string; href: string; icon: typeof LayoutDashboard };

export function MobileBottomNav() {
  const { role, user } = useAuth();
  const location = useLocation();
  const [moreOpen, setMoreOpen] = useState(false);
  const brand = useStoreBrand();
  const { isPlatformAdmin } = useStore();
  const items = getMenuItems(role).filter((i) => i.url !== "/receivable-amount" || moduleEnabled(brand, "receivables"));
  const voiceOn = moduleEnabled(brand, "voice_billing");
  const allowed = new Set(items.map((item) => item.url));

  const pos: QuickTab = { key: "pos", label: "POS", path: "/sales", href: "/sales?new=1", icon: ShoppingCart };
  const voice: QuickTab = { key: "voice", label: "Voice", path: "/sales", href: "/sales?new=1&voice=1", icon: Mic };
  const inventory: QuickTab = { key: "items", label: "Items", path: "/products", href: "/products", icon: Package };
  const history: QuickTab = { key: "history", label: "History", path: "/sales", href: "/sales#history", icon: Receipt };
  const stock: QuickTab = { key: "stock", label: "Stock", path: "/stock-adjustments", href: "/stock-adjustments", icon: ClipboardList };
  const orders: QuickTab = { key: "orders", label: "Orders", path: "/purchase-orders", href: "/purchase-orders", icon: FileText };
  const alerts: QuickTab = { key: "alerts", label: "Alerts", path: "/inventory-alerts", href: "/inventory-alerts", icon: Bell };
  const customers: QuickTab = { key: "customers", label: "Customers", path: "/customers", href: "/customers", icon: UserCircle };

  const preferred = role === "stock_keeper"
    ? [inventory, stock, orders, alerts]
    : role === "cashier"
      ? [pos, ...(voiceOn ? [voice] : []), customers, history]
      : [pos, ...(voiceOn ? [voice] : []), inventory, history];
  const quickTabs = preferred.filter((tab) => allowed.has(tab.path)).slice(0, 4);
  for (const item of items) {
    if (quickTabs.length >= 4) break;
    if (!quickTabs.some((tab) => tab.path === item.url)) {
      quickTabs.push({
        key: item.url,
        label: item.title.replace("Stock Adjustments", "Stock").replace("Purchase Orders", "Orders"),
        path: item.url,
        href: item.url,
        icon: icons[item.url] ?? LayoutDashboard,
      });
    }
  }

  const isTabActive = (tab: QuickTab) => {
    if (location.pathname !== tab.path) return false;
    if (tab.key === "voice") return new URLSearchParams(location.search).get("voice") === "1";
    if (tab.key === "pos") return new URLSearchParams(location.search).get("voice") !== "1" && location.hash !== "#history";
    if (tab.key === "history") return location.hash === "#history";
    return true;
  };

  return (
    <>
      <nav aria-label="Mobile navigation" className="fixed inset-x-0 bottom-0 z-40 h-[calc(4rem+env(safe-area-inset-bottom))] border-t border-border/70 bg-background/95 backdrop-blur md:hidden">
        <div className="mx-auto flex h-16 max-w-xl items-stretch px-1">
          {quickTabs.map((tab) => {
            const Icon = tab.icon;
            const active = isTabActive(tab);
            return (
              <Link
                key={tab.key}
                to={tab.href}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "flex min-w-0 flex-1 flex-col items-center justify-center gap-1 px-1 text-muted-foreground transition-colors",
                  active && "text-primary",
                )}
              >
                <Icon className="h-5 w-5 shrink-0" />
                <span className="max-w-full truncate text-[10px] font-medium">{tab.label}</span>
              </Link>
            );
          })}
          <Button type="button" variant="ghost" onClick={() => setMoreOpen(true)} className="h-16 min-w-0 flex-1 flex-col gap-1 rounded-none px-1 text-muted-foreground">
            <MoreHorizontal className="h-5 w-5" />
            <span className="text-[10px] font-medium">More</span>
          </Button>
        </div>
      </nav>

      <Sheet open={moreOpen} onOpenChange={setMoreOpen}>
        <SheetContent side="bottom" className="max-h-[80svh] overflow-y-auto rounded-t-lg pb-[max(1.5rem,env(safe-area-inset-bottom))]">
          <SheetHeader className="mb-4 text-left">
            <SheetTitle>More</SheetTitle>
          </SheetHeader>
          <div className="grid grid-cols-2 gap-2">
            {items.map((item) => {
              const Icon = icons[item.url] ?? LayoutDashboard;
              return (
                <Link
                  key={item.url}
                  to={item.url}
                  onClick={() => setMoreOpen(false)}
                  className={cn(
                    "flex min-h-12 items-center gap-3 border-b border-border/60 px-3 py-2 text-sm",
                    location.pathname === item.url ? "text-primary" : "text-foreground",
                  )}
                >
                  <Icon className="h-4 w-4 shrink-0" />
                  <span className="min-w-0 truncate">{item.title}</span>
                </Link>
              );
            })}
            {isPlatformAdmin && (
              <Link to="/super-admin" onClick={() => setMoreOpen(false)} className="flex min-h-12 items-center gap-3 border-b border-border/60 px-3 py-2 text-sm text-foreground">
                <Crown className="h-4 w-4 shrink-0" />
                <span>Super Admin</span>
              </Link>
            )}
            {role === "admin" && isAdminPanelUser(user?.email) && (
              <Link to="/admin" onClick={() => setMoreOpen(false)} className="flex min-h-12 items-center gap-3 border-b border-border/60 px-3 py-2 text-sm text-foreground">
                <Shield className="h-4 w-4 shrink-0" />
                <span>Admin Panel</span>
              </Link>
            )}
          </div>
        </SheetContent>
      </Sheet>
    </>
  );
}