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

const menuItems = [
  { title: "Dashboard", url: "/", icon: LayoutDashboard },
  { title: "Suppliers", url: "/suppliers", icon: Users },
  { title: "Products", url: "/products", icon: Package },
  { title: "Sales", url: "/sales", icon: ShoppingCart },
  { title: "Customers", url: "/customers", icon: UserCircle },
  { title: "Returns", url: "/returns", icon: RotateCcw },
  { title: "Stock Adjustments", url: "/stock-adjustments", icon: ClipboardList },
  { title: "Purchase Orders", url: "/purchase-orders", icon: FileText },
  { title: "Expenses", url: "/expenses", icon: Receipt },
  { title: "Coupons", url: "/coupons", icon: Ticket },
  { title: "Employees", url: "/employees", icon: UserCog },
  { title: "Inventory Alerts", url: "/inventory-alerts", icon: Bell },
  { title: "Loyalty Program", url: "/loyalty", icon: Award },
  { title: "Locations", url: "/locations", icon: MapPin },
  { title: "Reports", url: "/reports", icon: BarChart3 },
  { title: "Settings", url: "/settings", icon: Settings },
];

export function AppSidebar() {
  const { state } = useSidebar();
  const location = useLocation();
  const { role } = useAuth();
  const currentPath = location.pathname;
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
            <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-[hsl(220,80%,55%)] to-[hsl(240,85%,65%)] flex items-center justify-center shadow-glow">
              <Store className="w-5 h-5 text-white drop-shadow-lg" />
            </div>
            {!isCollapsed && (
              <div>
                <h2 className="font-bold text-lg text-white drop-shadow-md">Bazar Sahara</h2>
                <p className="text-xs text-white/80 font-medium">POS System</p>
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
                return (
                  <SidebarMenuItem key={item.title}>
                    <SidebarMenuButton asChild>
                      <NavLink
                        to={item.url}
                        end={item.url === "/"}
                        className={getNavCls({ isActive: isItemActive })}
                        title={isCollapsed ? item.title : ""}
                      >
                        <item.icon className="w-5 h-5" />
                        {!isCollapsed && <span className="font-medium">{item.title}</span>}
                      </NavLink>
                    </SidebarMenuButton>
                  </SidebarMenuItem>
                );
              })}

              {/* Admin-only link */}
              {role === "admin" && (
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
              <span className="text-xs text-white/80 font-medium">System Online</span>
            )}
          </div>
        </div>
      </SidebarContent>
    </Sidebar>
  );
}
