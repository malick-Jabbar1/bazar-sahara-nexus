import { NavLink, useLocation } from "react-router-dom";
import {
  LayoutDashboard,
  Users,
  ShoppingCart,
  Package,
  BarChart3,
  Settings,
  Store,
  UserCircle,
  RotateCcw,
  ClipboardList,
  FileText,
  Receipt,
  Ticket,
  UserCog,
  Bell,
  Award,
  MapPin,
  Shield,
  Wallet,
  Barcode,
} from "lucide-react";

import {
  Sidebar,
  SidebarContent,
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  useSidebar,
} from "@/components/ui/sidebar";
import { useAuth } from "@/hooks/useAuth";
import { getMenuItems, isAdminPanelUser } from "@/lib/roleAccess";
import { useStore, useStoreBrand } from "@/hooks/useStore";
import { moduleEnabled } from "@/lib/storeBrand";
import { Crown } from "lucide-react";

const iconMap: Record<string, any> = {
  "/": LayoutDashboard,
  "/suppliers": Users,
  "/products": Package,
  "/generate-barcode": Barcode,
  "/sales": ShoppingCart,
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

export function AppSidebar() {
  const { state } = useSidebar();
  const location = useLocation();
  const { role, user } = useAuth();
  const currentPath = location.pathname;
  const brand = useStoreBrand();
  const { isPlatformAdmin, verdict } = useStore();
  const menuItems = getMenuItems(role).filter((i) => i.url !== "/receivable-amount" || moduleEnabled(brand, "receivables"));
  const isCollapsed = state === "collapsed";

  const isActive = (path: string) => {
    if (path === "/" && currentPath === "/") return true;
    if (path !== "/" && currentPath.startsWith(path)) return true;
    return false;
  };

  const getNavCls = ({ isActive }: { isActive: boolean }) =>
    isActive
      ? "bg-gradient-to-r from-[hsl(220,80%,55%)] to-[hsl(240,85%,65%)] text-white shadow-glow font-semibold"
      : "hover:bg-white/10 text-white/70 hover:text-white font-medium";

  return (
    <Sidebar collapsible="icon">
      <SidebarContent className="bg-gradient-to-b from-[hsl(220,60%,15%)] to-[hsl(220,70%,10%)] border-r border-sidebar-border shadow-elegant">
        {/* App Header */}
        <div className="p-4 border-b border-sidebar-border/50">
          <div className="flex items-center gap-2">
            {brand.logo_url ? <img src={brand.logo_url} alt="" className="w-8 h-8 rounded-lg bg-white object-contain" /> : (
            <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-[hsl(220,80%,55%)] to-[hsl(240,85%,65%)] flex items-center justify-center shadow-glow">
              <Store className="w-5 h-5 text-white drop-shadow-lg" />
            </div>)}
            {!isCollapsed && (
              <div>
                <h2 className="font-bold text-lg text-white drop-shadow-md">{brand.name}</h2>
                <p className="text-xs text-white/80 font-medium">Powered by Pioneer Digital Solutions</p>
              </div>
            )}
          </div>
        </div>

        <SidebarGroup>
          <SidebarGroupLabel className="text-white/90 font-semibold">Main Navigation</SidebarGroupLabel>

          <SidebarGroupContent>
            <SidebarMenu>
            {menuItems.map((item) => {
                const isItemActive = isActive(item.url);
                const Icon = iconMap[item.url] || LayoutDashboard;
                return (
                  <SidebarMenuItem key={item.title}>
                    <SidebarMenuButton asChild>
                      <NavLink
                        to={item.url}
                        end={item.url === "/"}
                        className={getNavCls({ isActive: isItemActive })}
                        title={isCollapsed ? item.title : ""}
                      >
                        <Icon className="w-5 h-5" />
                        {!isCollapsed && <span className="font-medium">{item.title}</span>}
                      </NavLink>
                    </SidebarMenuButton>
                  </SidebarMenuItem>
                );
              })}

              {isPlatformAdmin && (
                <SidebarMenuItem>
                  <SidebarMenuButton asChild>
                    <NavLink to="/super-admin" className={getNavCls({ isActive: isActive("/super-admin") })} title={isCollapsed ? "Super Admin" : ""}>
                      <Crown className="w-5 h-5" />
                      {!isCollapsed && <span className="font-medium">Super Admin</span>}
                    </NavLink>
                  </SidebarMenuButton>
                </SidebarMenuItem>
              )}

              {/* Admin-only link */}
              {role === "admin" && isAdminPanelUser(user?.email) && (
                <SidebarMenuItem>
                  <SidebarMenuButton asChild>
                    <NavLink
                      to="/admin"
                      className={getNavCls({ isActive: isActive("/admin") })}
                      title={isCollapsed ? "Admin Panel" : ""}
                    >
                      <Shield className="w-5 h-5" />
                      {!isCollapsed && <span className="font-medium">Admin Panel</span>}
                    </NavLink>
                  </SidebarMenuButton>
                </SidebarMenuItem>
              )}
            </SidebarMenu>
          </SidebarGroupContent>
        </SidebarGroup>

        {/* Status indicator */}
        <div className="mt-auto p-4 border-t border-sidebar-border/50">
          <div className="flex items-center gap-2">
            <div className="w-2 h-2 bg-success rounded-full animate-pulse shadow-success" />
            {!isCollapsed && (
              <span className="text-xs text-white/80 font-medium">{verdict && verdict.state !== "active" && verdict.state !== "forever" ? verdict.message : "System Online"}</span>
            )}
          </div>
        </div>
      </SidebarContent>
    </Sidebar>
  );
}
