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
import { toast } from "sonner";
import { Shield, Search, Users, RefreshCw, UserCog } from "lucide-react";
import { format } from "date-fns";

interface UserProfile {
  user_id: string;
  display_name: string | null;
  email: string | null;
  created_at: string;
  role: AppRole | null;
}

const ROLES: AppRole[] = ["admin", "manager", "cashier", "stock_keeper"];

const roleBadgeVariant = (role: AppRole | null): "default" | "secondary" | "outline" | "destructive" => {
  switch (role) {
    case "admin": return "default";
    case "manager": return "secondary";
    case "cashier": return "outline";
    case "stock_keeper": return "outline";
    default: return "outline";
  }
};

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
  const [pendingChange, setPendingChange] = useState<{ userId: string; displayName: string | null; newRole: AppRole } | null>(null);
  const [saving, setSaving] = useState(false);

  const loadUsers = useCallback(async () => {
    setLoading(true);
    try {
      // Fetch all profiles
      const { data: profiles, error: profilesError } = await supabase
        .from("profiles")
        .select("user_id, display_name, email, created_at")
        .order("created_at", { ascending: true });

      if (profilesError) throw profilesError;

      // Fetch all roles
      const { data: roles, error: rolesError } = await supabase
        .from("user_roles")
        .select("user_id, role");

      if (rolesError) throw rolesError;

      const roleMap: Record<string, AppRole> = {};
      roles?.forEach(r => { roleMap[r.user_id] = r.role as AppRole; });

      const merged: UserProfile[] = (profiles || []).map(p => ({
        user_id: p.user_id,
        display_name: p.display_name,
        email: p.email,
        created_at: p.created_at,
        role: roleMap[p.user_id] || null,
      }));

      setUsers(merged);
    } catch (err: any) {
      toast.error("Failed to load users: " + err.message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadUsers();
  }, [loadUsers]);

  // Guard: only admins can access (after hooks)
  if (role !== "admin") {
    return <Navigate to="/" replace />;
  }

  const handleRoleChange = (userId: string, displayName: string | null, newRole: AppRole) => {
    // Don't allow changing your own role
    if (userId === user?.id) {
      toast.error("You cannot change your own role.");
      return;
    }
    setPendingChange({ userId, displayName, newRole });
  };

  const confirmRoleChange = async () => {
    if (!pendingChange) return;
    setSaving(true);

    try {
      // Check if user already has a role row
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

      toast.success(`Role updated to "${pendingChange.newRole.replace("_", " ")}" for ${pendingChange.displayName || "user"}`);
      setPendingChange(null);
      await loadUsers();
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
        <Button variant="outline" onClick={loadUsers} disabled={loading} className="gap-2">
          <RefreshCw className={`h-4 w-4 ${loading ? "animate-spin" : ""}`} />
          Refresh
        </Button>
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

      {/* User Management Table */}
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
          {/* Search */}
          <div className="relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
            <Input
              placeholder="Search by name, email or role..."
              value={searchQuery}
              onChange={e => setSearchQuery(e.target.value)}
              className="pl-9"
            />
          </div>

          {/* Table */}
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
                      <RefreshCw className="h-5 w-5 animate-spin mx-auto mb-2" />
                      Loading users...
                    </TableCell>
                  </TableRow>
                ) : filteredUsers.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={5} className="text-center py-10 text-muted-foreground">
                      No users found
                    </TableCell>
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
                          onValueChange={(val) => handleRoleChange(u.user_id, u.display_name, val as AppRole)}
                        >
                          <SelectTrigger className="w-40 ml-auto">
                            <SelectValue placeholder="Select role" />
                          </SelectTrigger>
                          <SelectContent>
                            {ROLES.map(r => (
                              <SelectItem key={r} value={r} className="capitalize">
                                {r.replace("_", " ")}
                              </SelectItem>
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
    </div>
  );
}
