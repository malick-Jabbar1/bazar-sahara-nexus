import type { AppRole } from "@/hooks/useAuth";

/** Routes each role is allowed to access. Admin gets everything. */
const ROLE_ROUTES: Record<AppRole, string[]> = {
  admin: ["*"],
  manager: [
    "/", "/suppliers", "/products", "/generate-barcode", "/camera-pack-counter", "/sales", "/customers", "/returns",
    "/stock-adjustments", "/purchase-orders", "/expenses", "/coupons",
    "/employees", "/inventory-alerts", "/loyalty", "/locations",
    "/reports", "/settings", "/profile", "/receivable-amount", "/supplier-payable", "/contact", "/shift-close",
  ],
  cashier: [
    "/", "/camera-pack-counter", "/sales", "/shift-close", "/customers", "/receivable-amount", "/returns", "/coupons", "/loyalty", "/profile", "/settings", "/contact",
  ],
  stock_keeper: [
    "/", "/products", "/generate-barcode", "/camera-pack-counter", "/stock-adjustments", "/purchase-orders",
    "/inventory-alerts", "/locations", "/profile", "/settings", "/contact",
  ],
};

export function canAccessRoute(role: AppRole | null, path: string): boolean {
  if (!role) return false;
  const allowed = ROLE_ROUTES[role];
  if (allowed.includes("*")) return true;
  return allowed.includes(path);
}

export function getMenuItems(role: AppRole | null) {
  const allItems = [
    { title: "Dashboard", url: "/" },
    { title: "Suppliers", url: "/suppliers" },
    { title: "Supplier Payable", url: "/supplier-payable" },
    { title: "Products", url: "/products" },
    { title: "Generate Barcode", url: "/generate-barcode" },
    { title: "Camera Pack Counter", url: "/camera-pack-counter" },
    { title: "Sales", url: "/sales" },
    { title: "Shift Close", url: "/shift-close" },
    { title: "Customers", url: "/customers" },
    { title: "Receivable Amount", url: "/receivable-amount" },
    { title: "Returns", url: "/returns" },
    { title: "Stock Adjustments", url: "/stock-adjustments" },
    { title: "Purchase Orders", url: "/purchase-orders" },
    { title: "Expenses", url: "/expenses" },
    { title: "Coupons", url: "/coupons" },
    { title: "Employees", url: "/employees" },
    { title: "Inventory Alerts", url: "/inventory-alerts" },
    { title: "Loyalty Program", url: "/loyalty" },
    { title: "Locations", url: "/locations" },
    { title: "Reports", url: "/reports" },
    { title: "Settings", url: "/settings" },
    { title: "Contact & Support", url: "/contact" },
  ];

  if (!role) return [];
  if (role === "admin") return allItems;
  const allowed = ROLE_ROUTES[role];
  return allItems.filter((item) => allowed.includes(item.url));
}

/**
 * The Admin Panel entry is only surfaced for this account — every other
 * user (including other admins) has it auto-hidden from the sidebar.
 */
export const ADMIN_PANEL_EMAIL = "ajmallack@gmail.com";

export function isAdminPanelUser(email?: string | null): boolean {
  return (email ?? "").trim().toLowerCase() === ADMIN_PANEL_EMAIL;
}
