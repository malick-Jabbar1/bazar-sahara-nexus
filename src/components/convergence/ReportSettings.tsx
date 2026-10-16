import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Checkbox } from "@/components/ui/checkbox";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Loader2, Mail } from "lucide-react";
import { toast } from "sonner";

const DAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

interface S {
  enabled: boolean; recipients: string[]; frequency: string; send_hour_utc: number; weekday: number;
  include_pass_rate: boolean; include_mismatches: boolean; include_recent_runs: boolean;
  app_url: string | null; last_sent_at: string | null; last_error: string | null;
}
const DEFAULTS: S = {
  enabled: false, recipients: [], frequency: "weekly", send_hour_utc: 4, weekday: 1,
  include_pass_rate: true, include_mismatches: true, include_recent_runs: true,
  app_url: null, last_sent_at: null, last_error: null,
};

export function ReportSettings() {
  const [s, setS] = useState<S>(DEFAULTS);
  const [recipientsText, setRecipientsText] = useState("");
  const [saving, setSaving] = useState(false);
  const [testing, setTesting] = useState(false);

  useEffect(() => {
    supabase.from("convergence_report_settings").select("*").eq("id", 1).maybeSingle().then(({ data }) => {
      if (data) { setS({ ...DEFAULTS, ...data }); setRecipientsText(data.recipients.join(", ")); }
    });
  }, []);

  const parseRecipients = () => recipientsText.split(/[,\s]+/).map((e) => e.trim()).filter(Boolean);

  const save = async () => {
    const recipients = parseRecipients();
    const bad = recipients.filter((e) => !EMAIL_RE.test(e));
    if (bad.length) { toast.error(`Invalid email: ${bad.join(", ")}`); return false; }
    if (recipients.length > 20) { toast.error("Up to 20 recipients"); return false; }
    setSaving(true);
    const row = {
      id: 1, enabled: s.enabled, recipients, frequency: s.frequency, send_hour_utc: s.send_hour_utc, weekday: s.weekday,
      include_pass_rate: s.include_pass_rate, include_mismatches: s.include_mismatches, include_recent_runs: s.include_recent_runs,
      app_url: window.location.origin, updated_at: new Date().toISOString(),
    };
    const { error } = await supabase.from("convergence_report_settings").upsert(row);
    setSaving(false);
    if (error) { toast.error(error.message); return false; }
    setS((p) => ({ ...p, recipients, app_url: row.app_url }));
    toast.success("Report settings saved");
    return true;
  };

  const sendTest = async () => {
    if (!(await save())) return;
    setTesting(true);
    const { data, error } = await supabase.functions.invoke("send-convergence-report", { body: { trigger: "test" } });
    setTesting(false);
    if (error) {
      const details = "context" in error ? await (error as { context: Response }).context.text().catch(() => "") : "";
      let msg = error.message;
      try { msg = JSON.parse(details).error ?? msg; } catch { /* keep */ }
      toast.error(`Test email failed: ${msg}`);
    } else toast.success(`Test report sent (${data?.runs ?? 0} runs)`);
  };

  const hourLocal = (h: number) => {
    const d = new Date(); d.setUTCHours(h, 0, 0, 0);
    return d.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
  };

  return (
    <Card>
      <CardHeader className="flex flex-row items-center justify-between space-y-0">
        <CardTitle className="text-base flex items-center gap-2"><Mail className="h-4 w-4 text-primary" /> Scheduled email reports</CardTitle>
        <div className="flex items-center gap-2">
          <Label htmlFor="report-enabled" className="text-sm">On</Label>
          <Switch id="report-enabled" checked={s.enabled} onCheckedChange={(v) => setS({ ...s, enabled: v })} />
        </div>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="space-y-1">
          <Label htmlFor="report-recipients">Recipients (comma separated)</Label>
          <Input id="report-recipients" value={recipientsText} onChange={(e) => setRecipientsText(e.target.value)} placeholder="qa@example.com, lead@example.com" />
        </div>
        <div className="flex flex-wrap gap-3">
          <div className="space-y-1">
            <Label>How often</Label>
            <Select value={s.frequency} onValueChange={(v) => setS({ ...s, frequency: v })}>
              <SelectTrigger className="w-32" aria-label="Frequency"><SelectValue /></SelectTrigger>
              <SelectContent><SelectItem value="daily">Daily</SelectItem><SelectItem value="weekly">Weekly</SelectItem></SelectContent>
            </Select>
          </div>
          {s.frequency === "weekly" && (
            <div className="space-y-1">
              <Label>Day</Label>
              <Select value={String(s.weekday)} onValueChange={(v) => setS({ ...s, weekday: Number(v) })}>
                <SelectTrigger className="w-36" aria-label="Weekday"><SelectValue /></SelectTrigger>
                <SelectContent>{DAYS.map((d, i) => <SelectItem key={d} value={String(i)}>{d}</SelectItem>)}</SelectContent>
              </Select>
            </div>
          )}
          <div className="space-y-1">
            <Label>Time</Label>
            <Select value={String(s.send_hour_utc)} onValueChange={(v) => setS({ ...s, send_hour_utc: Number(v) })}>
              <SelectTrigger className="w-40" aria-label="Send time"><SelectValue /></SelectTrigger>
              <SelectContent>{Array.from({ length: 24 }, (_, h) => (
                <SelectItem key={h} value={String(h)}>{hourLocal(h)} ({String(h).padStart(2, "0")}:00 UTC)</SelectItem>
              ))}</SelectContent>
            </Select>
          </div>
        </div>
        <div className="flex flex-wrap gap-4">
          {([["include_pass_rate", "Pass rate"], ["include_mismatches", "Cycle mismatches"], ["include_recent_runs", "Links to recent runs"]] as const).map(([k, label]) => (
            <label key={k} className="flex items-center gap-2 text-sm">
              <Checkbox checked={s[k]} onCheckedChange={(v) => setS({ ...s, [k]: v === true })} /> {label}
            </label>
          ))}
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Button onClick={save} disabled={saving}>{saving && <Loader2 className="h-4 w-4 animate-spin mr-2" />}Save</Button>
          <Button variant="outline" onClick={sendTest} disabled={testing || saving}>
            {testing && <Loader2 className="h-4 w-4 animate-spin mr-2" />}Send test now
          </Button>
          <span className="text-xs text-muted-foreground">
            {s.last_sent_at ? `Last scheduled send: ${new Date(s.last_sent_at).toLocaleString()}` : "Not sent on schedule yet"}
          </span>
        </div>
        {s.last_error && <p className="text-sm text-destructive">Last send failed: {s.last_error}</p>}
      </CardContent>
    </Card>
  );
}
