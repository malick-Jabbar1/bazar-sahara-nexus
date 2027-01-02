/** Employee roles are job titles for staff records only; sign-in access stays with the four login roles. */
export const EMPLOYEE_ROLES = [
  { value: "admin", label: "Admin" },
  { value: "manager", label: "Manager" },
  { value: "cashier", label: "Cashier" },
  { value: "stock_keeper", label: "Stock Keeper" },
  { value: "salesman", label: "Salesman / Counter Staff" },
  { value: "helper", label: "Helper / Loader" },
  { value: "merchandiser", label: "Merchandiser" },
  { value: "accountant", label: "Accountant" },
  { value: "purchasing_officer", label: "Purchasing Officer" },
  { value: "recovery_officer", label: "Recovery Officer" },
  { value: "delivery_rider", label: "Delivery Rider / Driver" },
  { value: "packer", label: "Packer / Dispatch Staff" },
  { value: "computer_operator", label: "Computer Operator" },
  { value: "security_guard", label: "Security Guard" },
  { value: "cleaner", label: "Cleaner" },
  { value: "other", label: "Other (type your own)" },
] as const;

export type EmployeeRole = (typeof EMPLOYEE_ROLES)[number]["value"];

/** Shows the typed title for a custom role and a readable fallback for roles saved by older versions. */
export function employeeRoleLabel(role?: string, customRole?: string): string {
  if (role === "other") return customRole?.trim() || "Other";
  const known = EMPLOYEE_ROLES.find(r => r.value === role);
  if (known) return known.label;
  return role ? role.replace(/_/g, " ").replace(/\b\w/g, c => c.toUpperCase()) : "—";
}
