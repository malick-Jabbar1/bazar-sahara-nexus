import { useState, useEffect, useCallback } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth, AppRole } from "@/hooks/useAuth";
import { Navigate } from "react-router-dom";
import {
  Card, CardContent, CardDescription, CardHeader, CardTitle,
} from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select";
import {
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from "@/components/ui/table";
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent,
  AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Calendar } from "@/components/ui/calendar";
import { toast } from "sonner";
import { Shield, Search, Users, RefreshCw, UserCog, History, Download, FileText, FileSpreadsheet, Filter, X, CalendarIcon, ChevronLeft, ChevronRight, Wrench } from "lucide-react";
import { exportToCSV } from "@/lib/export";
import { downloadAuditLogPDF } from "@/lib/pdfExport";
import { getSupplierNormalizationReport, type SupplierNormalizationDiagnostic } from "@/lib/storage";
import { format } from "date-fns";
import { cn } from "@/lib/utils";
import type { DateRange } from "react-day-picker";

interface UserProfile {
  user_id: string;
  display_name: string | null;
  email: string | null;
  created_at: string;
  role: AppRole | null;
}

interface AuditEntry {
  id: string;
  performed_by: string;
  action: string;
  target_user_id: string | null;
  details: Record<string, any>;
  created_at: string;
  performer_name?: string;
  target_name?: string;
}

const ROLES: AppRole[] = ["admin", "manager", "cashier", "stock_keeper"];

const AUDIT_ACTIONS = [
  "role_change", "sign_in", "profile_update",
  "sale_created", "sale_deleted", "payment_received", "product_created", "product_updated", "product_deleted",
  "stock_adjustment", "customer_created", "customer_updated", "customer_deleted",
];

const roleBadgeColor = (role: AppRole | null) => {
  switch (role) {
    case "admin": return "bg-primary text-primary-foreground";
    case "manager": return "bg-accent text-accent-foreground";
    case "cashier": return "bg-success/20 text-success border-success/30";
    case "stock_keeper": return "bg-warning/20 text-warning border-warning/30";
    default: return "";
  }
};

export default function AdminPanel() {
  const { role, user } = useAuth();
  const [users, setUsers] = useState<UserProfile[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState("");
  const [pendingChange, setPendingChange] = useState<{ userId: string; displayName: string | null; newRole: AppRole; oldRole: AppRole | null } | null>(null);
  const [saving, setSaving] = useState(false);
  const [auditLog, setAuditLog] = useState<AuditEntry[]>([]);
  const [auditLoading, setAuditLoading] = useState(false);
  const [auditActionFilter, setAuditActionFilter] = useState<string>("all");
  const [auditDateFrom, setAuditDateFrom] = useState<string>("");
  const [auditDateTo, setAuditDateTo] = useState<string>("");
  const [auditSearch, setAuditSearch] = useState<string>("");
  const [pageSize, setPageSize] = useState<number>(() => {
    const v = parseInt(localStorage.getItem("auditPageSize") || "25", 10);
    return [10, 25, 50, 100].includes(v) ? v : 25;
  });
  const [customRangeOpen, setCustomRangeOpen] = useState(false);
  const [diagnostics, setDiagnostics] = useState<SupplierNormalizationDiagnostic[]>([]);
  const refreshDiagnostics = useCallback(() => {
    const report = getSupplierNormalizationReport();
    setDiagnostics(report);
    if (report.length) {
      // eslint-disable-next-line no-console
      console.groupCollapsed(`[Storage Diagnostics] ${report.length} supplier(s) needed normalization`);
      report.forEach(d => {
        // eslint-disable-next-line no-console
        console.log(`• ${d.name} (${d.id})`, d.normalizedFields);
      });
      // eslint-disable-next-line no-console
      console.groupEnd();
    }
  }, []);
  useEffect(() => { refreshDiagnostics(); }, [refreshDiagnostics]);

  // Per-filter pagination: key by filter signature so each saved view restores its own page.
  const filterKey = `${auditActionFilter}|${auditDateFrom}|${auditDateTo}|${auditSearch.trim().toLowerCase()}`;
  const [pageMap, setPageMap] = useState<Record<string, number>>(() => {
    try { return JSON.parse(localStorage.getItem("auditPageMap") || "{}"); } catch { return {}; }
  });
  const auditPage = pageMap[filterKey] ?? 1;
  const setAuditPage = (updater: number | ((p: number) => number)) => {
    setPageMap(prev => {
      const current = prev[filterKey] ?? 1;
      const next = typeof updater === "function" ? (updater as (p: number) => number)(current) : updater;
      const out = { ...prev, [filterKey]: Math.max(1, next) };
      localStorage.setItem("auditPageMap", JSON.stringify(out));
      return out;
    });
  };

  // Persist page size globally
  useEffect(() => { localStorage.setItem("auditPageSize", String(pageSize)); }, [pageSize]);

  // Export-scope confirmation
  const [exportConfirm, setExportConfirm] = useState<
    | { scope: "filtered" | "page"; format: "csv" | "pdf" }
    | null
  >(null);

  const loadUsers = useCallback(async () => {
    setLoading(true);
    try {
      const { data: profiles, error: profilesError } = await supabase
        .from("profiles")
        .select("user_id, display_name, email, created_at")
        .order("created_at", { ascending: true });
      if (profilesError) throw profilesError;

      const { data: roles, error: rolesError } = await supabase
        .from("user_roles")
        .select("user_id, role");
      if (rolesError) throw rolesError;

      const roleMap: Record<string, AppRole> = {};
      roles?.forEach(r => { roleMap[r.user_id] = r.role as AppRole; });

      setUsers((profiles || []).map(p => ({
        user_id: p.user_id,
        display_name: p.display_name,
        email: p.email,
        created_at: p.created_at,
        role: roleMap[p.user_id] || null,
      })));
    } catch (err: any) {
      toast.error("Failed to load users: " + err.message);
    } finally {
      setLoading(false);
    }
  }, []);

  const loadAuditLog = useCallback(async () => {
    setAuditLoading(true);
    try {
      const { data, error } = await supabase
        .from("audit_log")
        .select("*")
        .order("created_at", { ascending: false })
        .limit(1000);
      if (error) throw error;

      // Gather unique user IDs to resolve names
      const userIds = new Set<string>();
      (data || []).forEach(e => {
        userIds.add(e.performed_by);
        if (e.target_user_id) userIds.add(e.target_user_id);
      });

      const { data: profiles } = await supabase
        .from("profiles")
        .select("user_id, display_name, email")
        .in("user_id", Array.from(userIds));

      const nameMap: Record<string, string> = {};
      profiles?.forEach(p => { nameMap[p.user_id] = p.display_name || p.email || p.user_id; });

      setAuditLog((data || []).map(e => ({
        ...e,
        details: (e.details as Record<string, any>) || {},
        performer_name: nameMap[e.performed_by] || e.performed_by,
        target_name: e.target_user_id ? (nameMap[e.target_user_id] || e.target_user_id) : undefined,
      })));
    } catch (err: any) {
      toast.error("Failed to load audit log: " + err.message);
    } finally {
      setAuditLoading(false);
    }
  }, []);

  useEffect(() => {
    loadUsers();
    loadAuditLog();
  }, [loadUsers, loadAuditLog]);

  if (role !== "admin") return <Navigate to="/" replace />;

  const handleRoleChange = (userId: string, displayName: string | null, newRole: AppRole, oldRole: AppRole | null) => {
    if (userId === user?.id) {
      toast.error("You cannot change your own role.");
      return;
    }
    setPendingChange({ userId, displayName, newRole, oldRole });
  };

  const confirmRoleChange = async () => {
    if (!pendingChange || !user) return;
    setSaving(true);

    try {
      const { data: existing } = await supabase
        .from("user_roles")
        .select("id")
        .eq("user_id", pendingChange.userId)
        .single();

      if (existing) {
        const { error } = await supabase
          .from("user_roles")
          .update({ role: pendingChange.newRole })
          .eq("user_id", pendingChange.userId);
        if (error) throw error;
      } else {
        const { error } = await supabase
          .from("user_roles")
          .insert({ user_id: pendingChange.userId, role: pendingChange.newRole });
        if (error) throw error;
      }

      // Log to audit
      await supabase.from("audit_log").insert({
        performed_by: user.id,
        action: "role_change",
        target_user_id: pendingChange.userId,
        details: {
          old_role: pendingChange.oldRole,
          new_role: pendingChange.newRole,
          target_name: pendingChange.displayName,
        },
      });

      toast.success(`Role updated to "${pendingChange.newRole.replace("_", " ")}" for ${pendingChange.displayName || "user"}`);
      setPendingChange(null);
      await Promise.all([loadUsers(), loadAuditLog()]);
    } catch (err: any) {
      toast.error("Failed to update role: " + err.message);
    } finally {
      setSaving(false);
    }
  };

  const filteredUsers = users.filter(u =>
    (u.display_name?.toLowerCase() || "").includes(searchQuery.toLowerCase()) ||
    (u.email?.toLowerCase() || "").includes(searchQuery.toLowerCase()) ||
    (u.role || "").includes(searchQuery.toLowerCase())
  );

  const stats = {
    total: users.length,
    admins: users.filter(u => u.role === "admin").length,
    managers: users.filter(u => u.role === "manager").length,
    cashiers: users.filter(u => u.role === "cashier").length,
    stockKeepers: users.filter(u => u.role === "stock_keeper").length,
  };

  const filteredAuditLog = auditLog.filter(e => {
    if (auditActionFilter !== "all" && e.action !== auditActionFilter) return false;
    if (auditDateFrom) {
      const from = new Date(auditDateFrom);
      from.setHours(0, 0, 0, 0);
      if (new Date(e.created_at) < from) return false;
    }
    if (auditDateTo) {
      const to = new Date(auditDateTo);
      to.setHours(23, 59, 59, 999);
      if (new Date(e.created_at) > to) return false;
    }
    if (auditSearch.trim()) {
      const q = auditSearch.toLowerCase();
      const blob = `${e.performer_name || ""} ${e.target_name || ""} ${JSON.stringify(e.details)}`.toLowerCase();
      if (!blob.includes(q)) return false;
    }
    return true;
  });


  const totalPages = Math.max(1, Math.ceil(filteredAuditLog.length / pageSize));
  const currentPage = Math.min(auditPage, totalPages);
  const pagedAuditLog = filteredAuditLog.slice((currentPage - 1) * pageSize, currentPage * pageSize);

  const clearAuditFilters = () => {
    setAuditActionFilter("all");
    setAuditDateFrom("");
    setAuditDateTo("");
    setAuditSearch("");
  };
  const hasAuditFilters = auditActionFilter !== "all" || auditDateFrom || auditDateTo || auditSearch.trim();

  return (
    <div className="space-y-6 p-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-primary/10 flex items-center justify-center">
            <Shield className="w-5 h-5 text-primary" />
          </div>
          <div>
            <h1 className="text-3xl font-bold">Admin Panel</h1>
            <p className="text-muted-foreground">Manage user accounts and permissions</p>
          </div>
        </div>
        <div className="flex gap-2">
          <Button asChild variant="outline"><a href="/admin/convergence">Convergence Runs</a></Button>
          <Button variant="outline" onClick={() => { loadUsers(); loadAuditLog(); }} disabled={loading} className="gap-2">
            <RefreshCw className={`h-4 w-4 ${loading ? "animate-spin" : ""}`} />
            Refresh
          </Button>
        </div>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-4">
        {[
          { label: "Total Users", value: stats.total, icon: Users, color: "text-primary" },
          { label: "Admins", value: stats.admins, icon: Shield, color: "text-primary" },
          { label: "Managers", value: stats.managers, icon: UserCog, color: "text-accent" },
          { label: "Cashiers", value: stats.cashiers, icon: Users, color: "text-success" },
          { label: "Stock Keepers", value: stats.stockKeepers, icon: Users, color: "text-warning" },
        ].map(stat => (
          <Card key={stat.label} className="bg-card/80 backdrop-blur-sm border-border/50">
            <CardContent className="p-4">
              <div className="flex items-center gap-2 mb-2">
                <stat.icon className={`h-4 w-4 ${stat.color}`} />
                <span className="text-xs text-muted-foreground font-medium">{stat.label}</span>
              </div>
              <p className={`text-2xl font-bold ${stat.color}`}>{stat.value}</p>
            </CardContent>
          </Card>
        ))}
      </div>

      <Tabs defaultValue="users">
        <TabsList>
          <TabsTrigger value="users" className="gap-2"><UserCog className="h-4 w-4" /> User Roles</TabsTrigger>
          <TabsTrigger value="audit" className="gap-2"><History className="h-4 w-4" /> Audit Log</TabsTrigger>
          <TabsTrigger value="diagnostics" className="gap-2"><Wrench className="h-4 w-4" /> Diagnostics</TabsTrigger>
        </TabsList>

        {/* Users Tab */}
        <TabsContent value="users">
          <Card className="bg-card/80 backdrop-blur-sm border-border/50">
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <UserCog className="h-5 w-5" />
                User Roles
              </CardTitle>
              <CardDescription>
                Promote or demote users. Changes take effect on their next login or page refresh.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="relative">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                <Input placeholder="Search by name, email or role..." value={searchQuery} onChange={e => setSearchQuery(e.target.value)} className="pl-9" />
              </div>
              <div className="rounded-lg border overflow-hidden">
                <Table>
                  <TableHeader>
                    <TableRow className="bg-muted/50">
                      <TableHead>User</TableHead>
                      <TableHead>Email</TableHead>
                      <TableHead>Current Role</TableHead>
                      <TableHead>Member Since</TableHead>
                      <TableHead className="text-right">Change Role</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {loading ? (
                      <TableRow>
                        <TableCell colSpan={5} className="text-center py-10 text-muted-foreground">
                          <RefreshCw className="h-5 w-5 animate-spin mx-auto mb-2" /> Loading users...
                        </TableCell>
                      </TableRow>
                    ) : filteredUsers.length === 0 ? (
                      <TableRow>
                        <TableCell colSpan={5} className="text-center py-10 text-muted-foreground">No users found</TableCell>
                      </TableRow>
                    ) : filteredUsers.map(u => (
                      <TableRow key={u.user_id} className={u.user_id === user?.id ? "bg-primary/5" : ""}>
                        <TableCell className="font-medium">
                          <div className="flex items-center gap-2">
                            <div className="w-8 h-8 rounded-full bg-primary/10 flex items-center justify-center text-xs font-bold text-primary">
                              {(u.display_name || u.email || "?")[0].toUpperCase()}
                            </div>
                            <span>{u.display_name || "—"}</span>
                            {u.user_id === user?.id && (
                              <Badge variant="outline" className="text-[10px] text-primary border-primary/30">You</Badge>
                            )}
                          </div>
                        </TableCell>
                        <TableCell className="text-muted-foreground text-sm">{u.email}</TableCell>
                        <TableCell>
                          <Badge className={`capitalize ${roleBadgeColor(u.role)}`}>
                            {u.role?.replace("_", " ") || "No role"}
                          </Badge>
                        </TableCell>
                        <TableCell className="text-sm text-muted-foreground">
                          {format(new Date(u.created_at), "MMM dd, yyyy")}
                        </TableCell>
                        <TableCell className="text-right">
                          {u.user_id === user?.id ? (
                            <span className="text-xs text-muted-foreground italic">Cannot change own role</span>
                          ) : (
                            <Select
                              value={u.role || ""}
                              onValueChange={(val) => handleRoleChange(u.user_id, u.display_name, val as AppRole, u.role)}
                            >
                              <SelectTrigger className="w-40 ml-auto">
                                <SelectValue placeholder="Select role" />
                              </SelectTrigger>
                              <SelectContent>
                                {ROLES.map(r => (
                                  <SelectItem key={r} value={r} className="capitalize">{r.replace("_", " ")}</SelectItem>
                                ))}
                              </SelectContent>
                            </Select>
                          )}
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
              <p className="text-xs text-muted-foreground">
                <strong>Roles:</strong> Admin — full access & user management. Manager — all features except admin panel. Cashier — sales & customers. Stock Keeper — products, stock & purchase orders.
              </p>
            </CardContent>
          </Card>
        </TabsContent>

        {/* Audit Log Tab */}
        <TabsContent value="audit">
          <Card className="bg-card/80 backdrop-blur-sm border-border/50">
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <History className="h-5 w-5" />
                Audit Log
              </CardTitle>
              <CardDescription>Recent administrative actions and role changes</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              {/* Quick date-range chips */}
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-xs font-medium text-muted-foreground mr-1">Quick filter:</span>
                {(() => {
                  const today = new Date();
                  const startOfThisMonth = new Date(today.getFullYear(), today.getMonth(), 1);
                  const startOfLastMonth = new Date(today.getFullYear(), today.getMonth() - 1, 1);
                  const endOfLastMonth = new Date(today.getFullYear(), today.getMonth(), 0);

                  const ranges = [
                    { label: "Today", from: today, to: today },
                    {
                      label: "Last 7 days",
                      from: (() => { const d = new Date(); d.setDate(today.getDate() - 6); return d; })(),
                      to: today,
                    },
                    {
                      label: "Last 30 days",
                      from: (() => { const d = new Date(); d.setDate(today.getDate() - 29); return d; })(),
                      to: today,
                    },
                    { label: "This month", from: startOfThisMonth, to: today },
                    { label: "Last month", from: startOfLastMonth, to: endOfLastMonth },
                  ];

                  return ranges.map(({ label, from, to }) => {
                    const fromStr = format(from, "yyyy-MM-dd");
                    const toStr = format(to, "yyyy-MM-dd");
                    const isActive = auditDateFrom === fromStr && auditDateTo === toStr;
                    return (
                      <Button
                        key={label}
                        type="button"
                        variant={isActive ? "default" : "outline"}
                        size="sm"
                        className="h-7 text-xs rounded-full"
                        onClick={() => {
                          setAuditDateFrom(fromStr);
                          setAuditDateTo(toStr);
                        }}
                      >
                        {label}
                      </Button>
                    );
                  });
                })()}
                <Popover open={customRangeOpen} onOpenChange={setCustomRangeOpen}>
                  <PopoverTrigger asChild>
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      className="h-7 text-xs rounded-full gap-1"
                    >
                      <CalendarIcon className="h-3 w-3" /> Custom range
                    </Button>
                  </PopoverTrigger>
                  <PopoverContent className="w-auto p-0" align="start">
                    <Calendar
                      mode="range"
                      numberOfMonths={2}
                      selected={{
                        from: auditDateFrom ? new Date(auditDateFrom) : undefined,
                        to: auditDateTo ? new Date(auditDateTo) : undefined,
                      }}
                      onSelect={(range: DateRange | undefined) => {
                        setAuditDateFrom(range?.from ? format(range.from, "yyyy-MM-dd") : "");
                        setAuditDateTo(range?.to ? format(range.to, "yyyy-MM-dd") : "");
                        if (range?.from && range?.to) setCustomRangeOpen(false);
                      }}
                      className={cn("p-3 pointer-events-auto")}
                    />
                  </PopoverContent>
                </Popover>
                {(auditDateFrom || auditDateTo) && (
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    className="h-7 text-xs gap-1"
                    onClick={() => { setAuditDateFrom(""); setAuditDateTo(""); }}
                  >
                    <X className="h-3 w-3" /> Clear dates
                  </Button>
                )}
              </div>

              {/* Filters */}
              <div className="grid grid-cols-1 md:grid-cols-4 gap-3 p-3 rounded-lg border bg-muted/20">
                <div className="space-y-1">
                  <label className="text-xs font-medium text-muted-foreground flex items-center gap-1">
                    <Filter className="h-3 w-3" /> Action Type
                  </label>
                  <Select value={auditActionFilter} onValueChange={setAuditActionFilter}>
                    <SelectTrigger><SelectValue /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="all">All Actions</SelectItem>
                      {AUDIT_ACTIONS.map(a => (
                        <SelectItem key={a} value={a} className="capitalize">{a.replace(/_/g, " ")}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-1">
                  <label className="text-xs font-medium text-muted-foreground">From Date</label>
                  <Input type="date" value={auditDateFrom} onChange={e => setAuditDateFrom(e.target.value)} />
                </div>
                <div className="space-y-1">
                  <label className="text-xs font-medium text-muted-foreground">To Date</label>
                  <Input type="date" value={auditDateTo} onChange={e => setAuditDateTo(e.target.value)} />
                </div>
                <div className="space-y-1">
                  <label className="text-xs font-medium text-muted-foreground">Search</label>
                  <Input placeholder="User, target, details..." value={auditSearch} onChange={e => setAuditSearch(e.target.value)} />
                </div>
              </div>

              <div className="flex items-center justify-between flex-wrap gap-2">
                <p className="text-sm text-muted-foreground">
                  Showing <strong>{filteredAuditLog.length}</strong> of {auditLog.length} entries
                  {hasAuditFilters && (
                    <Button variant="ghost" size="sm" onClick={clearAuditFilters} className="ml-2 h-7 gap-1 text-xs">
                      <X className="h-3 w-3" /> Clear filters
                    </Button>
                  )}
                </p>
                <div className="flex gap-2">
                  <Button
                    variant="outline" size="sm" className="gap-2"
                    disabled={filteredAuditLog.length === 0}
                    onClick={() => setExportConfirm({ scope: "filtered", format: "csv" })}
                  >
                    <FileSpreadsheet className="h-4 w-4" />
                    Export CSV
                  </Button>
                  <Button
                    variant="outline" size="sm" className="gap-2"
                    disabled={filteredAuditLog.length === 0}
                    onClick={() => setExportConfirm({ scope: "filtered", format: "pdf" })}
                  >
                    <FileText className="h-4 w-4" />
                    Export PDF
                  </Button>
                </div>
              </div>
              <div className="rounded-lg border overflow-hidden">
                <Table>
                  <TableHeader>
                    <TableRow className="bg-muted/50">
                      <TableHead>Date</TableHead>
                      <TableHead>Performed By</TableHead>
                      <TableHead>Action</TableHead>
                      <TableHead>Target User</TableHead>
                      <TableHead>Details</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {auditLoading ? (
                      <TableRow>
                        <TableCell colSpan={5} className="text-center py-10 text-muted-foreground">
                          <RefreshCw className="h-5 w-5 animate-spin mx-auto mb-2" /> Loading...
                        </TableCell>
                      </TableRow>
                    ) : filteredAuditLog.length === 0 ? (
                      <TableRow>
                        <TableCell colSpan={5} className="text-center py-10 text-muted-foreground">
                          {auditLog.length === 0 ? "No audit entries yet" : "No entries match the current filters"}
                        </TableCell>
                      </TableRow>
                    ) : pagedAuditLog.map(entry => (
                      <TableRow key={entry.id}>
                        <TableCell className="text-sm text-muted-foreground whitespace-nowrap">
                          {format(new Date(entry.created_at), "MMM dd, yyyy HH:mm")}
                        </TableCell>
                        <TableCell className="font-medium">{entry.performer_name}</TableCell>
                        <TableCell>
                          <Badge variant="outline" className="capitalize">{entry.action.replace("_", " ")}</Badge>
                        </TableCell>
                        <TableCell>{entry.target_name || "—"}</TableCell>
                        <TableCell className="text-sm">
                          {entry.action === "role_change" && entry.details ? (
                            <span>
                              <Badge variant="outline" className="capitalize text-[10px] mr-1">{(entry.details.old_role || "none").replace("_", " ")}</Badge>
                              →
                              <Badge className={`capitalize text-[10px] ml-1 ${roleBadgeColor(entry.details.new_role)}`}>{(entry.details.new_role || "").replace("_", " ")}</Badge>
                            </span>
                          ) : entry.action === "sign_in" && entry.details ? (
                            <span className="text-muted-foreground">{entry.details.email}</span>
                          ) : entry.action === "profile_update" && entry.details ? (
                            <span className="text-muted-foreground">Name: {entry.details.display_name || "—"}</span>
                          ) : entry.action === "sale_created" && entry.details ? (
                            <span className="text-muted-foreground">Order {entry.details.order_number} — ${entry.details.total?.toFixed(2)} ({entry.details.items_count} items)</span>
                          ) : entry.action === "product_created" || entry.action === "product_updated" ? (
                            <span className="text-muted-foreground">{entry.details?.product_name} (SKU: {entry.details?.sku})</span>
                          ) : entry.action === "stock_adjustment" && entry.details ? (
                            <span className="text-muted-foreground">{entry.details.product_name}: {entry.details.type} {entry.details.quantity} ({entry.details.reason})</span>
                          ) : entry.action === "product_deleted" && entry.details ? (
                            <span className="text-muted-foreground">{entry.details.product_name}</span>
                          ) : entry.action === "customer_created" || entry.action === "customer_updated" ? (
                            <span className="text-muted-foreground">{entry.details?.customer_name} ({entry.details?.email || "—"})</span>
                          ) : entry.action === "customer_deleted" && entry.details ? (
                            <span className="text-muted-foreground">{entry.details.customer_name}</span>
                          ) : (
                            <span className="text-muted-foreground">{JSON.stringify(entry.details)}</span>
                          )}
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>

              {/* Pagination */}
              {filteredAuditLog.length > 0 && (
                <div className="flex items-center justify-between flex-wrap gap-2">
                  <div className="flex items-center gap-3 flex-wrap">
                    <p className="text-xs text-muted-foreground">
                      Page <strong>{currentPage}</strong> of {totalPages} ·{" "}
                      Showing {(currentPage - 1) * pageSize + 1}-
                      {Math.min(currentPage * pageSize, filteredAuditLog.length)} of {filteredAuditLog.length}
                    </p>
                    <div className="flex items-center gap-1">
                      <span className="text-xs text-muted-foreground">Rows:</span>
                      <Select value={String(pageSize)} onValueChange={v => { setPageSize(parseInt(v, 10)); setAuditPage(1); }}>
                        <SelectTrigger className="h-7 w-[72px] text-xs"><SelectValue /></SelectTrigger>
                        <SelectContent>
                          {[10, 25, 50, 100].map(n => (
                            <SelectItem key={n} value={String(n)} className="text-xs">{n}</SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>
                  </div>
                  <div className="flex items-center gap-1 flex-wrap">
                    <Button
                      variant="outline" size="sm" className="h-8 gap-1"
                      onClick={() => setExportConfirm({ scope: "page", format: "csv" })}
                    >
                      <FileSpreadsheet className="h-4 w-4" /> Page CSV
                    </Button>
                    <Button
                      variant="outline" size="sm" className="h-8 gap-1"
                      onClick={() => setExportConfirm({ scope: "page", format: "pdf" })}
                    >
                      <FileText className="h-4 w-4" /> Page PDF
                    </Button>
                    <Button
                      variant="outline" size="sm" className="h-8 gap-1"
                      onClick={() => setAuditPage(p => Math.max(1, p - 1))}
                      disabled={currentPage === 1}
                    >
                      <ChevronLeft className="h-4 w-4" /> Prev
                    </Button>
                    <Button
                      variant="outline" size="sm" className="h-8 gap-1"
                      onClick={() => setAuditPage(p => Math.min(totalPages, p + 1))}
                      disabled={currentPage === totalPages}
                    >
                      Next <ChevronRight className="h-4 w-4" />
                    </Button>
                  </div>
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="diagnostics">
          <Card>
            <CardHeader className="flex flex-row items-start justify-between gap-3">
              <div>
                <CardTitle className="flex items-center gap-2"><Wrench className="h-5 w-5" /> Storage Diagnostics</CardTitle>
                <CardDescription>
                  Fields that were normalized on read from local storage. Useful when
                  troubleshooting migrations from legacy supplier data shapes.
                </CardDescription>
              </div>
              <Button variant="outline" size="sm" onClick={refreshDiagnostics} className="gap-2">
                <RefreshCw className="h-4 w-4" /> Refresh
              </Button>
            </CardHeader>
            <CardContent>
              {diagnostics.length === 0 ? (
                <p className="text-sm text-muted-foreground">
                  No normalization needed — all supplier rows are already in the current schema.
                </p>
              ) : (
                <div className="space-y-4">
                  <p className="text-sm text-muted-foreground">
                    {diagnostics.length} supplier(s) had at least one field normalized. Details also
                    logged to the browser console for copy/paste.
                  </p>
                  <div className="rounded-md border">
                    <Table>
                      <TableHeader>
                        <TableRow>
                          <TableHead>Supplier</TableHead>
                          <TableHead>Field</TableHead>
                          <TableHead>Before</TableHead>
                          <TableHead>After</TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {diagnostics.flatMap(d =>
                          [
                            ...d.normalizedFields.map(f => ({ ...f, kind: 'coerced' as const })),
                            ...(d.defaultedFields ?? []).map(f => ({ ...f, kind: 'defaulted' as const })),
                          ].map((f, i) => (
                            <TableRow key={`${d.id}-${f.field}-${i}`}>
                              <TableCell className="font-medium">{d.name}</TableCell>
                              <TableCell><code className="text-xs">{f.field}</code></TableCell>
                              <TableCell className="text-xs capitalize text-muted-foreground">{f.kind}</TableCell>
                              <TableCell><code className="text-xs">{JSON.stringify(f.before)}</code></TableCell>
                              <TableCell><code className="text-xs">{JSON.stringify(f.after)}</code></TableCell>
                            </TableRow>
                          )),
                        )}
                      </TableBody>
                    </Table>
                  </div>
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>

      {/* Confirm Dialog */}
      <AlertDialog open={!!pendingChange} onOpenChange={open => !open && setPendingChange(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Confirm Role Change</AlertDialogTitle>
            <AlertDialogDescription>
              Change role for <strong>{pendingChange?.displayName || "this user"}</strong> to{" "}
              <strong className="capitalize">{pendingChange?.newRole?.replace("_", " ")}</strong>?
              This will change what they can access in the system.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction onClick={confirmRoleChange} disabled={saving}>
              {saving ? "Saving..." : "Confirm"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* Export scope confirmation */}
      <AlertDialog open={!!exportConfirm} onOpenChange={open => !open && setExportConfirm(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>
              Confirm export — {exportConfirm?.format.toUpperCase()}
            </AlertDialogTitle>
            <AlertDialogDescription asChild>
              <div className="space-y-2 text-sm">
                <p>
                  You are about to export the{" "}
                  <strong>
                    {exportConfirm?.scope === "page"
                      ? `current page only (page ${currentPage} of ${totalPages})`
                      : "entire filtered view"}
                  </strong>
                  {" "}as <strong>{exportConfirm?.format.toUpperCase()}</strong>.
                </p>
                <div className="rounded-md border bg-muted/30 p-3 text-xs space-y-1">
                  <div><strong>Rows in export:</strong>{" "}
                    {exportConfirm?.scope === "page" ? pagedAuditLog.length : filteredAuditLog.length}
                    {exportConfirm?.scope === "page" && (
                      <span className="text-muted-foreground"> (of {filteredAuditLog.length} filtered)</span>
                    )}
                  </div>
                  <div><strong>Action filter:</strong> {auditActionFilter === "all" ? "All actions" : auditActionFilter.replace(/_/g, " ")}</div>
                  <div><strong>Date range:</strong> {auditDateFrom || "—"} → {auditDateTo || "—"}</div>
                  <div><strong>Search:</strong> {auditSearch.trim() || "—"}</div>
                </div>
              </div>
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={() => {
                if (!exportConfirm) return;
                const rows = exportConfirm.scope === "page" ? pagedAuditLog : filteredAuditLog;
                const scopeLabel = exportConfirm.scope === "page"
                  ? `Page ${currentPage} of ${totalPages}`
                  : "Filtered view";
                if (exportConfirm.format === "csv") {
                  const data = rows.map(e => ({
                    date: format(new Date(e.created_at), "yyyy-MM-dd HH:mm:ss"),
                    performed_by: e.performer_name || e.performed_by,
                    action: e.action.replace(/_/g, " "),
                    target_user: e.target_name || "—",
                    details: JSON.stringify(e.details),
                  }));
                  const filename = exportConfirm.scope === "page"
                    ? `audit_log_page_${currentPage}`
                    : "audit_log";
                  const ok = exportToCSV(data, filename, [
                    { key: "date", label: "Date" },
                    { key: "performed_by", label: "Performed By" },
                    { key: "action", label: "Action" },
                    { key: "target_user", label: "Target User" },
                    { key: "details", label: "Details" },
                  ]);
                  if (ok) toast.success(`${scopeLabel} exported as CSV (${rows.length} rows)`);
                } else {
                  const ok = downloadAuditLogPDF(rows, scopeLabel);
                  if (ok) toast.success(`${scopeLabel} downloaded as PDF (${rows.length} rows)`);
                }
                setExportConfirm(null);
              }}
            >
              Download
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
