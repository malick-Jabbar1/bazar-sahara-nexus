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
  Globe2,
  Barcode,
  ChevronLeft, ChevronRight,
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
import { Crown, LifeBuoy, Calculator } from "lucide-react";
import { PioneerLogo } from "@/components/brand/PioneerLogo";
import { PLATFORM_APP, PLATFORM_SUPPORT } from "@/lib/platform";
import pioneerEmblem from "@/assets/pioneer-sidebar-logo.png.asset.json";

const iconMap: Record<string, any> = {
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
  "/contact": LifeBuoy,
};

export function AppSidebar() {
  const { state, toggleSidebar, isMobile, setOpenMobile } = useSidebar();
  const location = useLocation();
  const { role, user } = useAuth();
  const currentPath = location.pathname;
  const brand = useStoreBrand();
  const { isPlatformAdmin, verdict } = useStore();
  const menuItems = getMenuItems(role).filter((i) => i.url !== "/receivable-amount" || moduleEnabled(brand, "receivables"));
  const isCollapsed = !isMobile && state === "collapsed";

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
      <SidebarContent className="bg-gradient-to-b from-[hsl(214,60%,13%)] to-midnight border-r border-sidebar-border shadow-elegant">
        {/* App Header */}
        <div className={`${isCollapsed ? "p-2" : "p-4"} border-b border-sidebar-border/50`}>
          <button className="mb-2 flex h-8 w-full items-center justify-center rounded-md hover:bg-white/10 text-white" onClick={toggleSidebar} aria-label={isMobile ? "Close sidebar" : isCollapsed ? "Maximize sidebar" : "Minimize sidebar"} title={isCollapsed ? "Maximize sidebar" : "Minimize sidebar"}>{isCollapsed ? <ChevronRight className="h-5 w-5" /> : <ChevronLeft className="h-5 w-5" />}</button>
          {isCollapsed ? (
            <div className="flex justify-center" title={PLATFORM_APP.name}><PioneerLogo size={32} /></div>
          ) : (
            <div className="pbe-sidebar-brand rounded-xl p-3 space-y-3">
              <h2 className="pbe-imperial-title font-display text-[19px] font-black leading-snug tracking-wide">{PLATFORM_APP.name}</h2>
              <div className="flex items-center gap-2 border-t border-gold/25 pt-3">
                <img src={pioneerEmblem.url} alt="Pioneer Digital Solutions logo" className="h-12 w-12 shrink-0 rounded-full object-contain border border-gold/50 shadow-glow" />
                <p className="min-w-0 text-sm font-bold leading-snug text-gold">{PLATFORM_SUPPORT.name}</p>
              </div>
              <p className="text-[9px] font-semibold tracking-[0.18em] text-gold">{PLATFORM_APP.slogan}</p>
            </div>
          )}
        </div>

        <SidebarGroup>
          <SidebarGroupLabel className="text-white/90 font-semibold">Main Navigation</SidebarGroupLabel>

          <SidebarGroupContent>
            <SidebarMenu>
              <SidebarMenuItem>
                <SidebarMenuButton asChild tooltip="View Public Website">
                  <NavLink to="/welcome" className="pbe-website-link" onClick={() => { if (isMobile) setOpenMobile(false); }}>
                    <Globe2 className="h-5 w-5" />
                    {!isCollapsed && <span>View Public Website</span>}
                  </NavLink>
                </SidebarMenuButton>
              </SidebarMenuItem>
            {menuItems.map((item) => {
                const isItemActive = isActive(item.url);
                const Icon = iconMap[item.url] || LayoutDashboard;
                return (
                  <SidebarMenuItem key={item.title}>
                    <SidebarMenuButton asChild tooltip={item.title}>
                      <NavLink
                        onClick={() => { if (isMobile) setOpenMobile(false); }}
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
