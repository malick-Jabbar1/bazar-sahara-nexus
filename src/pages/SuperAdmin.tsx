import { SoftwareControls, SoftwarePaymentControls } from "@/components/platform/SoftwareControls";
import { BUSINESS_TYPES, UNIT_LABELS, businessLabel, businessUnits, normalizeBusinessType } from "@/lib/businessTypes";
import { PricingControls, ApplicationControls } from "@/components/platform/PlatformControls";
import { useMemo, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useSearchParams } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { Switch } from "@/components/ui/switch";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { toast } from "sonner";
import { Crown, Eye, EyeOff, KeyRound, Loader2, MessageCircle, Plus, Search, Store, Trash2, UserPlus, Wallet } from "lucide-react";
import { evaluateLicense, type LicenseInfo } from "@/lib/storeLicense";
import { PAYMENT_METHOD_OPTIONS } from "@/lib/receivables";
import { PLATFORM_SUPPORT } from "@/lib/platform";
import { superAdminCall } from "@/lib/superAdminApi";
import { deleteStoreConfirmed } from "@/lib/promotions";
import { PromotionControls } from "@/components/platform/PromotionControls";

type StoreRow = Record<string, any> & { id: string; name: string; plan_type: string; status: string; renewal_date: string | null; grace_days: number; fee: number; currency: string; modules: Record<string, boolean> };
type Cred = { id: string; store_id: string; user_id: string; username: string; role: string; changed_by_user: boolean };
type ArchivedPayment = { id: string; store_name: string; currency: string; amount: number; method: string; reference: string | null; paid_at: string; period_end: string | null };
type Payment = { id: string; store_id: string; amount: number; method: string; reference: string | null; note: string | null; paid_at: string; period_end: string | null };

const MODULES = [
  { key: "voice_billing", label: "Voice Billing" },
  { key: "receivables", label: "Receivable Amount" },
  { key: "wholesale_units", label: "Wholesale units (Man, Pao, Packs)" },
  { key: "multilingual", label: "Urdu / Arabic / Persian names" },
];
const ROLE_LABEL: Record<string, string> = { admin: "Store Admin", manager: "Manager", cashier: "Cashier", stock_keeper: "Stock Keeper" };
const money = (n: number, cur = "PKR") => `${cur} ${Number(n || 0).toLocaleString("en-US", { minimumFractionDigits: 0, maximumFractionDigits: 2 })}`;
const methods = PAYMENT_METHOD_OPTIONS;

const call = superAdminCall;

function verdictOf(s: StoreRow) {
  const lic: LicenseInfo = { status: s.status, plan_type: s.plan_type, renewal_date: s.renewal_date, grace_days: s.grace_days, server_time: new Date().toISOString() };
  return evaluateLicense(lic, Date.now(), 0, true);
}
function StatusBadge({ s }: { s: StoreRow }) {
  const v = verdictOf(s);
  const map: Record<string, [string, string]> = {
    blocked: ["Blocked", "bg-destructive text-destructive-foreground"], expired: ["Locked – overdue", "bg-destructive text-destructive-foreground"],
    grace: ["Payment overdue", "bg-warning text-warning-foreground"], due_soon: ["Expiring soon", "bg-warning/30 text-warning"],
    forever: ["Forever", "bg-primary text-primary-foreground"], active: ["Active", "bg-success/20 text-success"],
  };
  const [label, cls] = map[v.state] ?? [v.state, ""];
  return <Badge className={cls}>{label}</Badge>;
}

const emptyStore = { name: "", tagline: "", owner_name: "", phone: "", whatsapp: "", email: "", address: "", tax_number: "", logo_url: "",
  primary_color: "#1e3a8a", accent_color: "#d4a017", invoice_terms: "", invoice_footer: "Thank You for Shopping with Us!",
  plan_type: "monthly", fee: 0, currency: "PKR", renewal_date: "", grace_days: 5, notes: "", business_type: "karyana",
  modules: { voice_billing: true, receivables: true, wholesale_units: true, multilingual: true } as Record<string, boolean> };

export default function SuperAdmin() {
  const qc = useQueryClient();
  const [params, setParams] = useSearchParams();
  const tab = params.get("tab") ?? "stores";
  const search = params.get("q") ?? "";
  const setParam = (k: string, v: string) => { const p = new URLSearchParams(params); v ? p.set(k, v) : p.delete(k); setParams(p, { replace: true }); };

  const { data, isLoading } = useQuery({
    queryKey: ["super-admin"],
    queryFn: async () => {
      const [s, c, p, a] = await Promise.all([
        supabase.from("stores").select("*").order("created_at"),
        supabase.from("store_credentials").select("id,store_id,user_id,username,role,changed_by_user"),
        supabase.from("store_payments").select("*").order("paid_at", { ascending: false }),
        supabase.from("store_payment_archive").select("id,store_name,currency,amount,method,reference,paid_at,period_end").order("paid_at", { ascending: false }),
      ]);
      if (s.error) throw s.error;
      return { stores: (s.data ?? []) as StoreRow[], creds: (c.data ?? []) as Cred[], payments: (p.data ?? []) as Payment[], archived: (a.data ?? []) as ArchivedPayment[] };
    },
  });
  const refresh = () => qc.invalidateQueries({ queryKey: ["super-admin"] });
  const stores = data?.stores ?? [];
  const filtered = stores.filter((s) => !search || `${s.name} ${s.owner_name ?? ""} ${s.phone ?? ""}`.toLowerCase().includes(search.toLowerCase()));

  const [editing, setEditing] = useState<{ id?: string; form: typeof emptyStore; username: string; password: string; email: string } | null>(null);
  const [paying, setPaying] = useState<StoreRow | null>(null);
  const [logins, setLogins] = useState<StoreRow | null>(null);
  const [deleting, setDeleting] = useState<StoreRow | null>(null);
  const [busy, setBusy] = useState(false);

  const totals = useMemo(() => {
    const vs = stores.map(verdictOf);
    return {
      revenue: [...(data?.payments ?? []), ...(data?.archived ?? [])].reduce((a, p) => a + Number(p.amount), 0),
      active: vs.filter((v) => !v.locked).length,
      overdue: vs.filter((v) => v.state === "grace" || v.state === "expired" || v.state === "due_soon").length,
      blocked: vs.filter((v) => v.state === "blocked").length,
    };
  }, [stores, data?.payments, data?.archived]);

  const save = async () => {
    if (!editing) return;
    setBusy(true);
    try {
      const store = { ...editing.form, fee: Number(editing.form.fee) || 0, grace_days: Number(editing.form.grace_days) || 0 };
      if (editing.id) await call({ action: "update_store", store_id: editing.id, store });
      else await call({ action: "create_store", store, username: editing.username, password: editing.password, email: editing.email });
      toast.success(editing.id ? "Store updated" : "Store created with its admin login");
      setEditing(null); refresh();
    } catch (e) { toast.error((e as Error).message); } finally { setBusy(false); }
  };
  const toggleBlock = async (s: StoreRow) => {
    const next = s.status === "blocked" ? "active" : "blocked";
    if (next === "blocked" && !confirm(`Block ${s.name}? Their staff will be locked out until you unblock.`)) return;
    try { await call({ action: "set_status", store_id: s.id, status: next }); toast.success(next === "blocked" ? "Store blocked" : "Store unblocked"); refresh(); }
    catch (e) { toast.error((e as Error).message); }
  };
  const remind = (s: StoreRow) => {
    const num = (s.whatsapp || s.phone || "").replace(/\D/g, "");
    const due = s.renewal_date ? new Date(s.renewal_date).toLocaleDateString("en-GB") : "";
    const text = `Dear ${s.name}, your POS subscription renewal of ${money(s.fee, s.currency)} is due on ${due}. ${PLATFORM_SUPPORT.paymentDetails ? `Please pay to ${PLATFORM_SUPPORT.paymentDetails} ` : ""}to keep your store active. Thank you, ${PLATFORM_SUPPORT.name}.`;
    window.open(`https://wa.me/${num}?text=${encodeURIComponent(text)}`, "_blank");
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <Crown className="h-8 w-8 text-warning" />
          <div><h1 className="text-3xl font-bold">Super Admin</h1><p className="text-muted-foreground">Client stores, branding, logins and subscriptions</p></div>
        </div>
        <Button className="gap-2" onClick={() => setEditing({ form: { ...emptyStore, modules: { ...emptyStore.modules } }, username: "", password: "", email: "" })}><Plus className="h-4 w-4" />New store</Button>
      </div>

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {[["Revenue collected", money(totals.revenue)], ["Active stores", totals.active], ["Due / overdue", totals.overdue], ["Blocked", totals.blocked]].map(([l, v]) => (
          <Card key={l as string}><CardContent className="p-4"><div className="text-xs text-muted-foreground">{l}</div><div className="text-2xl font-bold">{v}</div></CardContent></Card>
        ))}
      </div>

      <Tabs value={tab} onValueChange={(v) => setParam("tab", v === "stores" ? "" : v)}>
        <TabsList className="h-auto flex flex-wrap justify-start"><TabsTrigger value="stores">Stores</TabsTrigger><TabsTrigger value="logins">All logins</TabsTrigger><TabsTrigger value="payments">Revenue collection</TabsTrigger><TabsTrigger value="pricing">Public pricing</TabsTrigger><TabsTrigger value="applications">Store requests</TabsTrigger><TabsTrigger value="software">Software catalog</TabsTrigger><TabsTrigger value="software-payments">Software payments</TabsTrigger><TabsTrigger value="promotions">Promotions</TabsTrigger></TabsList>

        <TabsContent value="stores" className="space-y-3">
          <div className="relative max-w-sm"><Search className="absolute left-3 top-3 h-4 w-4 text-muted-foreground" /><Input className="pl-9" placeholder="Search stores" value={search} onChange={(e) => setParam("q", e.target.value)} /></div>
          {isLoading ? <Loader2 className="h-6 w-6 animate-spin" /> : (
            <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
              {filtered.map((s) => {
                const v = verdictOf(s);
                return (
                  <Card key={s.id} className="overflow-hidden">
                    <div className="h-2" style={{ background: `linear-gradient(90deg, ${s.primary_color}, ${s.accent_color})` }} />
                    <CardHeader className="pb-2">
                      <div className="flex items-start gap-3">
                        {s.logo_url ? <img src={s.logo_url} alt="" className="h-12 w-12 rounded-lg bg-white object-contain" /> : <div className="flex h-12 w-12 items-center justify-center rounded-lg bg-muted"><Store className="h-6 w-6" /></div>}
                        <div className="min-w-0 flex-1">
                          <CardTitle className="truncate text-lg">{s.name}</CardTitle>
                          <div className="truncate text-xs text-muted-foreground">{s.tagline}</div>
                        </div>
                        <StatusBadge s={s} />
                      </div>
                    </CardHeader>
                    <CardContent className="space-y-3 text-sm">
                      <div className="grid grid-cols-2 gap-1">
                        <span className="text-muted-foreground">Business</span><span>{businessLabel(s.business_type)}</span>
                        <span className="text-muted-foreground">Plan</span><span className="capitalize">{s.plan_type} · {money(s.fee, s.currency)}</span>
                        <span className="text-muted-foreground">Renewal</span><span>{s.plan_type === "forever" ? "Never" : s.renewal_date ? new Date(s.renewal_date).toLocaleDateString("en-GB") : "—"}</span>
                        <span className="text-muted-foreground">Owner</span><span className="truncate">{s.owner_name || "—"} {s.phone ? `· ${s.phone}` : ""}</span>
                      </div>
                      {v.state !== "active" && v.state !== "forever" && <p className="text-xs text-warning">{v.message}</p>}
                      <div className="flex flex-wrap gap-2">
                        <Button size="sm" variant="outline" onClick={() => setEditing({ id: s.id, form: { ...emptyStore, ...Object.fromEntries(Object.entries(s).map(([k, x]) => [k, x ?? ""])), modules: { ...emptyStore.modules, ...s.modules } } as any, username: "", password: "", email: "" })}>Edit & branding</Button>
                        <Button size="sm" variant="outline" className="gap-1" onClick={() => setLogins(s)}><KeyRound className="h-3 w-3" />Logins</Button>
                        {s.plan_type !== "forever" && <Button size="sm" className="gap-1" onClick={() => setPaying(s)}><Wallet className="h-3 w-3" />Record payment</Button>}
                        {s.plan_type !== "forever" && <Button size="sm" variant="secondary" className="gap-1" onClick={() => remind(s)}><MessageCircle className="h-3 w-3" />Remind</Button>}
                        <Button size="sm" variant={s.status === "blocked" ? "default" : "destructive"} onClick={() => toggleBlock(s)}>{s.status === "blocked" ? "Unblock" : "Block"}</Button>
                        <Button size="sm" variant="outline" className="gap-1 border-destructive/60 text-destructive hover:bg-destructive hover:text-destructive-foreground" onClick={() => setDeleting(s)}><Trash2 className="h-3 w-3" />Delete store</Button>
                      </div>
                    </CardContent>
                  </Card>
                );
              })}
              {!filtered.length && <p className="text-muted-foreground">No stores yet.</p>}
            </div>
          )}
        </TabsContent>

        <TabsContent value="promotions"><PromotionControls stores={stores.map((x) => ({ id: x.id, name: x.name }))} /></TabsContent>
        <TabsContent value="software"><SoftwareControls /></TabsContent>
        <TabsContent value="software-payments"><SoftwarePaymentControls /></TabsContent>
        <TabsContent value="pricing"><PricingControls /></TabsContent>
        <TabsContent value="applications"><ApplicationControls /></TabsContent>
        <TabsContent value="logins"><CredentialsTable creds={data?.creds ?? []} stores={stores} onChanged={refresh} /></TabsContent>

        <TabsContent value="payments">
          <Card><CardContent className="p-0 overflow-x-auto">
            <Table>
              <TableHeader><TableRow><TableHead>Date</TableHead><TableHead>Store</TableHead><TableHead>Amount</TableHead><TableHead>Method</TableHead><TableHead>Reference</TableHead><TableHead>Paid until</TableHead></TableRow></TableHeader>
              <TableBody>
                {(data?.payments ?? []).map((p) => {
                  const s = stores.find((x) => x.id === p.store_id);
                  return <TableRow key={p.id}><TableCell>{new Date(p.paid_at).toLocaleDateString("en-GB")}</TableCell><TableCell>{s?.name}</TableCell><TableCell>{money(p.amount, s?.currency)}</TableCell><TableCell>{methods.find((m: any) => m.value === p.method)?.label ?? p.method}</TableCell><TableCell>{p.reference || "—"}</TableCell><TableCell>{p.period_end ? new Date(p.period_end).toLocaleDateString("en-GB") : "—"}</TableCell></TableRow>;
                })}
                {(data?.archived ?? []).map((p) => (
                  <TableRow key={p.id}><TableCell>{new Date(p.paid_at).toLocaleDateString("en-GB")}</TableCell><TableCell>{p.store_name} <span className="text-muted-foreground">(deleted store)</span></TableCell><TableCell>{money(p.amount, p.currency)}</TableCell><TableCell>{methods.find((m: any) => m.value === p.method)?.label ?? p.method}</TableCell><TableCell>{p.reference || "—"}</TableCell><TableCell>{p.period_end ? new Date(p.period_end).toLocaleDateString("en-GB") : "—"}</TableCell></TableRow>
                ))}
                {!data?.payments?.length && !data?.archived?.length && <TableRow><TableCell colSpan={6} className="text-center text-muted-foreground">No payments recorded yet.</TableCell></TableRow>}
              </TableBody>
            </Table>
          </CardContent></Card>
        </TabsContent>
      </Tabs>

      {editing && <StoreDialog editing={editing} setEditing={setEditing} busy={busy} onSave={save} />}
      {deleting && <DeleteStoreDialog store={deleting} logins={(data?.creds ?? []).filter((c) => c.store_id === deleting.id).length} onClose={() => setDeleting(null)} onDone={refresh} />}
      {paying && <PaymentDialog store={paying} onClose={() => setPaying(null)} onDone={refresh} />}
      {logins && <LoginsDialog store={logins} creds={(data?.creds ?? []).filter((c) => c.store_id === logins.id)} onClose={() => setLogins(null)} onChanged={refresh} />}
    </div>
  );
}

function DeleteStoreDialog({ store, logins, onClose, onDone }: { store: StoreRow; logins: number; onClose: () => void; onDone: () => void }) {
  const [typed, setTyped] = useState("");
  const [busy, setBusy] = useState(false);
  const ready = deleteStoreConfirmed(store.name, typed);
  const remove = async () => {
    if (!ready) return;
    setBusy(true);
    try {
      const r = await call({ action: "delete_store", store_id: store.id, confirm_name: typed.trim() });
      if (r?.logins_failed) toast.warning(`${store.name} was deleted, but ${r.logins_failed} login(s) could not be removed. They no longer belong to any store.`);
      else toast.success(`${store.name} deleted with ${r?.logins_removed ?? 0} login(s)`);
      onDone(); onClose();
    } catch (e) { toast.error((e as Error).message); } finally { setBusy(false); }
  };
  return (
    <Dialog open onOpenChange={(v) => !v && !busy && onClose()}>
      <DialogContent>
        <DialogHeader><DialogTitle>Delete {store.name}?</DialogTitle><DialogDescription>This permanently removes the store. It cannot be undone.</DialogDescription></DialogHeader>
        <div className="space-y-3 text-sm">
          <ul className="list-disc space-y-1 pl-5">
            <li><strong>Removed:</strong> the store, its branding and its {logins} login(s). Staff can no longer sign in.</li>
            <li><strong>Kept:</strong> payments already collected stay in Revenue collection, marked as a deleted store.</li>
            <li><strong>Not affected:</strong> sales, stock and customer records saved on the store's own phones and computers cannot be erased from here.</li>
          </ul>
          <p className="text-muted-foreground">To pause a store without erasing anything, use Block instead.</p>
          <div className="space-y-1"><Label htmlFor="delete-store-name">Type <strong>{store.name}</strong> to confirm</Label><Input id="delete-store-name" autoComplete="off" value={typed} onChange={(e) => setTyped(e.target.value)} /></div>
        </div>
        <DialogFooter>
          <Button variant="outline" disabled={busy} onClick={onClose}>Keep store</Button>
          <Button variant="destructive" disabled={!ready || busy} onClick={remove}>{busy ? "Deleting…" : "Delete store permanently"}</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function StoreDialog({ editing, setEditing, busy, onSave }: any) {
  const f = editing.form;
  const set = (k: string, v: unknown) => setEditing({ ...editing, form: { ...f, [k]: v } });
  const field = (k: string, label: string, props: any = {}) => (
    <div className="space-y-1"><Label htmlFor={`f-${k}`}>{label}</Label><Input id={`f-${k}`} value={f[k] ?? ""} onChange={(e) => set(k, e.target.value)} {...props} /></div>
  );
  const onLogo = (file?: File) => {
    if (!file) return;
    if (file.size > 300_000) { toast.error("Use a logo under 300 KB"); return; }
    const r = new FileReader(); r.onload = () => set("logo_url", r.result); r.readAsDataURL(file);
  };
  return (
    <Dialog open onOpenChange={(o) => !o && setEditing(null)}>
      <DialogContent className="max-w-3xl max-h-[90vh] overflow-y-auto">
        <DialogHeader><DialogTitle>{editing.id ? `Edit ${f.name}` : "New client store"}</DialogTitle><DialogDescription>Branding shows on this store's screens, receipts and invoices.</DialogDescription></DialogHeader>
        <div className="grid gap-3 sm:grid-cols-2">
          {field("name", "Business name")}{field("tagline", "Tagline")}
          {field("owner_name", "Owner name")}{field("phone", "Phone")}
          {field("whatsapp", "WhatsApp")}{field("email", "Email")}
          {field("address", "Address")}{field("tax_number", "NTN / Tax number")}
          <div className="space-y-1"><Label htmlFor="f-logo">Logo</Label><Input id="f-logo" type="file" accept="image/*" onChange={(e) => onLogo(e.target.files?.[0])} />{f.logo_url && <img src={f.logo_url} alt="Logo preview" className="h-12 rounded bg-white p-1" />}</div>
          <div className="grid grid-cols-2 gap-2">
            <div className="space-y-1"><Label htmlFor="f-pc">Main colour</Label><Input id="f-pc" type="color" value={f.primary_color} onChange={(e) => set("primary_color", e.target.value)} /></div>
            <div className="space-y-1"><Label htmlFor="f-ac">Accent colour</Label><Input id="f-ac" type="color" value={f.accent_color} onChange={(e) => set("accent_color", e.target.value)} /></div>
          </div>
          <div className="space-y-1 sm:col-span-2"><Label htmlFor="f-terms">Invoice terms</Label><Textarea id="f-terms" value={f.invoice_terms ?? ""} onChange={(e) => set("invoice_terms", e.target.value)} placeholder="e.g. Goods once sold will not be returned" /></div>
          {field("invoice_footer", "Closing greeting")}
          <div className="space-y-1 sm:col-span-2"><Label>Business type</Label>
            <Select value={f.business_type || "karyana"} onValueChange={(v) => set("business_type", v)}><SelectTrigger aria-label="Business type"><SelectValue /></SelectTrigger>
              <SelectContent>{BUSINESS_TYPES.map((b) => <SelectItem key={b.id} value={b.id}>{b.label}</SelectItem>)}</SelectContent></Select>
            <p className="text-xs text-muted-foreground">This store will only see these units: {businessUnits(normalizeBusinessType(f.business_type)).map((u) => UNIT_LABELS[u]).join(", ")}. Products already saved keep their unit.</p>
          </div>
          <div className="space-y-1"><Label>Plan</Label>
            <Select value={f.plan_type} onValueChange={(v) => set("plan_type", v)}><SelectTrigger aria-label="Plan"><SelectValue /></SelectTrigger>
              <SelectContent><SelectItem value="monthly">Monthly</SelectItem><SelectItem value="yearly">Yearly</SelectItem><SelectItem value="forever">Forever (lifetime)</SelectItem></SelectContent></Select>
          </div>
          {field("fee", f.plan_type === "forever" ? "One-time fee" : "Fee per period", { type: "number", min: 0 })}
          {f.plan_type !== "forever" && field("renewal_date", "Next renewal date", { type: "date" })}
          {f.plan_type !== "forever" && field("grace_days", "Grace days after due date", { type: "number", min: 0 })}
          <div className="sm:col-span-2 space-y-2 rounded-lg border p-3">
            <div className="font-medium">Modules</div>
            {MODULES.map((m) => (
              <div key={m.key} className="flex items-center justify-between"><Label htmlFor={`m-${m.key}`}>{m.label}</Label>
                <Switch id={`m-${m.key}`} checked={f.modules?.[m.key] !== false} onCheckedChange={(c) => set("modules", { ...f.modules, [m.key]: c })} /></div>
            ))}
          </div>
          {!editing.id && (
            <div className="sm:col-span-2 grid gap-3 rounded-lg border border-primary/40 p-3 sm:grid-cols-3">
              <div className="sm:col-span-3 font-medium">Store Admin login</div>
              <div className="space-y-1"><Label htmlFor="f-user">Username</Label><Input id="f-user" value={editing.username} onChange={(e) => setEditing({ ...editing, username: e.target.value })} /></div>
              <div className="space-y-1"><Label htmlFor="f-pass">Password</Label><Input id="f-pass" type="password" autoComplete="new-password" value={editing.password} onChange={(e) => setEditing({ ...editing, password: e.target.value })} placeholder="At least 8 characters" /></div>
              <div className="space-y-1"><Label htmlFor="f-lemail">Login email (optional)</Label><Input id="f-lemail" type="email" value={editing.email} onChange={(e) => setEditing({ ...editing, email: e.target.value })} /></div>
            </div>
          )}
        </div>
        <DialogFooter><Button variant="outline" onClick={() => setEditing(null)}>Cancel</Button><Button disabled={busy} onClick={onSave}>{busy && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}Save store</Button></DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function PaymentDialog({ store, onClose, onDone }: { store: StoreRow; onClose: () => void; onDone: () => void }) {
  const [amount, setAmount] = useState(String(store.fee || ""));
  const [method, setMethod] = useState("cash");
  const [reference, setReference] = useState("");
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const submit = async () => {
    setBusy(true);
    try {
      const r = await call({ action: "record_payment", store_id: store.id, amount: Number(amount), method, reference, note });
      toast.success(`Payment saved. Paid until ${new Date(r.renewal_date).toLocaleDateString("en-GB")}`);
      onDone(); onClose();
    } catch (e) { toast.error((e as Error).message); } finally { setBusy(false); }
  };
  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent>
        <DialogHeader><DialogTitle>Record payment — {store.name}</DialogTitle><DialogDescription>Extends the {store.plan_type} subscription and unblocks the store.</DialogDescription></DialogHeader>
        <div className="space-y-3">
          <div className="space-y-1"><Label htmlFor="p-amt">Amount ({store.currency})</Label><Input id="p-amt" type="number" min={0} value={amount} onChange={(e) => setAmount(e.target.value)} /></div>
          <div className="space-y-1"><Label>Method</Label>
            <Select value={method} onValueChange={setMethod}><SelectTrigger aria-label="Method"><SelectValue /></SelectTrigger>
              <SelectContent>{methods.map((m: any) => <SelectItem key={m.value} value={m.value}>{m.label}</SelectItem>)}</SelectContent></Select>
          </div>
          <div className="space-y-1"><Label htmlFor="p-ref">Reference / TID</Label><Input id="p-ref" value={reference} onChange={(e) => setReference(e.target.value)} /></div>
          <div className="space-y-1"><Label htmlFor="p-note">Note</Label><Input id="p-note" value={note} onChange={(e) => setNote(e.target.value)} /></div>
        </div>
        <DialogFooter><Button variant="outline" onClick={onClose}>Cancel</Button><Button disabled={busy} onClick={submit}>Save payment</Button></DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function PasswordCell({ c }: { c: Cred }) {
  return <span className="text-xs text-muted-foreground">{c.changed_by_user ? "Changed by store" : "Private — reset only"}</span>;
}

function useResetPassword(onChanged: () => void) {
  return async (c: Cred) => {
    const pw = prompt(`New password for ${c.username} (at least 8 characters)`);
    if (!pw) return;
    try { await call({ action: "reset_password", user_id: c.user_id, password: pw }); toast.success("Password reset"); onChanged(); }
    catch (e) { toast.error((e as Error).message); }
  };
}

function CredentialsTable({ creds, stores, onChanged }: { creds: Cred[]; stores: StoreRow[]; onChanged: () => void }) {
  const reset = useResetPassword(onChanged);
  return (
    <Card><CardContent className="p-0 overflow-x-auto">
      <Table>
        <TableHeader><TableRow><TableHead>Store</TableHead><TableHead>Username</TableHead><TableHead>Role</TableHead><TableHead>Password</TableHead><TableHead /></TableRow></TableHeader>
        <TableBody>
          {creds.map((c) => (
            <TableRow key={c.id}><TableCell>{stores.find((s) => s.id === c.store_id)?.name}</TableCell><TableCell className="font-mono">{c.username}</TableCell><TableCell>{ROLE_LABEL[c.role] ?? c.role}</TableCell><TableCell><PasswordCell c={c} /></TableCell>
              <TableCell><Button size="sm" variant="outline" onClick={() => reset(c)}>Reset password</Button></TableCell></TableRow>
          ))}
          {!creds.length && <TableRow><TableCell colSpan={5} className="text-center text-muted-foreground">No logins allotted yet.</TableCell></TableRow>}
        </TableBody>
      </Table>
    </CardContent></Card>
  );
}

function LoginsDialog({ store, creds, onClose, onChanged }: { store: StoreRow; creds: Cred[]; onClose: () => void; onChanged: () => void }) {
  const [username, setUsername] = useState(""); const [password, setPassword] = useState(""); const [role, setRole] = useState("cashier"); const [name, setName] = useState("");
  const [busy, setBusy] = useState(false);
  const add = async () => {
    setBusy(true);
    try { await call({ action: "add_login", store_id: store.id, username, password, role, display_name: name }); toast.success("Login added"); setUsername(""); setPassword(""); setName(""); onChanged(); }
    catch (e) { toast.error((e as Error).message); } finally { setBusy(false); }
  };
  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-w-3xl max-h-[90vh] overflow-y-auto">
        <DialogHeader><DialogTitle>Logins — {store.name}</DialogTitle><DialogDescription>Staff sign in with these usernames. Store users can change their own password; you can reset it anytime.</DialogDescription></DialogHeader>
        <CredentialsTable creds={creds} stores={[store]} onChanged={onChanged} />
        <div className="grid gap-2 rounded-lg border p-3 sm:grid-cols-4">
          <div className="sm:col-span-4 flex items-center gap-2 font-medium"><UserPlus className="h-4 w-4" />Add login</div>
          <Input aria-label="Display name" placeholder="Name" value={name} onChange={(e) => setName(e.target.value)} />
          <Input aria-label="New username" placeholder="Username" value={username} onChange={(e) => setUsername(e.target.value)} />
          <Input aria-label="New password" type="password" autoComplete="new-password" placeholder="Password" value={password} onChange={(e) => setPassword(e.target.value)} />
          <Select value={role} onValueChange={setRole}><SelectTrigger aria-label="Role"><SelectValue /></SelectTrigger>
            <SelectContent>{Object.entries(ROLE_LABEL).map(([k, v]) => <SelectItem key={k} value={k}>{v}</SelectItem>)}</SelectContent></Select>
          <Button className="sm:col-span-4" disabled={busy} onClick={add}>Add login</Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
