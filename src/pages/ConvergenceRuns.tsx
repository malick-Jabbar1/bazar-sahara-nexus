import { useEffect, useMemo, useRef, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { Checkbox } from "@/components/ui/checkbox";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { ReportSettings } from "@/components/convergence/ReportSettings";
import { compareCycles } from "@/lib/compareRuns";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Sheet, SheetContent, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { ArrowLeft, Columns2, Layers, Download, ExternalLink, GitCompare, Loader2, MessageSquare, RefreshCw, Sparkles } from "lucide-react";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { CartesianGrid, Line, LineChart, Bar, BarChart, ResponsiveContainer, Tooltip, XAxis, YAxis, Legend } from "recharts";
import { format } from "date-fns";
import {
  ConvergenceFilters, RangePreset, StatusFilter, filterRuns, loadFilters, saveFilters, runsToCsv, buildTrend, filterByCycles, DivergenceFilter, CycleRow,
} from "@/lib/convergenceFilters";

interface Run {
  id: string; created_at: string; run_label: string; branch: string | null; commit_sha: string | null;
  ci_run_url: string | null; summary_html_url: string | null; status: string;
  total_cycles: number; failed_cycles: number;
}
interface Cycle { cycle: number; expected: number | null; actual: number | null; diverged: boolean }

const RANGES: { value: RangePreset; label: string }[] = [
  { value: "today", label: "Today" }, { value: "7d", label: "Last 7 days" },
  { value: "30d", label: "Last 30 days" }, { value: "all", label: "All time" }, { value: "custom", label: "Custom" },
];
const STATUSES: { value: StatusFilter; label: string }[] = [
  { value: "all", label: "All" }, { value: "fail", label: "Failed" }, { value: "pass", label: "Passed" },
];

export default function ConvergenceRuns() {
  const [runs, setRuns] = useState<Run[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [filters, setFilters] = useState<ConvergenceFilters>(loadFilters);
  const [selected, setSelected] = useState<Run | null>(null);
  const [picked, setPicked] = useState<string[]>([]);
  const [comparing, setComparing] = useState(false);
  const [patternIds, setPatternIds] = useState<string[] | null>(null);
  const [params, setParams] = useSearchParams();
  const togglePick = (id: string) => setPicked((p) => p.includes(id) ? p.filter((x) => x !== id) : p.length >= 50 ? p : [...p, id]);

  const load = async () => {
    setLoading(true); setError(null);
    const { data, error } = await supabase.from("convergence_runs")
      .select("id,created_at,run_label,branch,commit_sha,ci_run_url,summary_html_url,status,total_cycles,failed_cycles")
      .order("created_at", { ascending: false }).limit(1000);
    if (error) setError(error.message); else setRuns(data ?? []);
    setLoading(false);
  };
  useEffect(() => { load(); }, []);
  // Deep link from email reports: /admin/convergence?run=<id>
  useEffect(() => {
    const id = params.get("run");
    if (!id || !runs.length) return;
    const r = runs.find((x) => x.id === id);
    if (r) setSelected(r);
    params.delete("run"); setParams(params, { replace: true });
  }, [runs, params, setParams]);
  useEffect(() => { saveFilters(filters); }, [filters]);

  const [allCycles, setAllCycles] = useState<CycleRow[]>([]);
  useEffect(() => {
    const ids = runs.map((r) => r.id);
    if (!ids.length) { setAllCycles([]); return; }
    (async () => {
      const out: CycleRow[] = [];
      for (let i = 0; i < ids.length; i += 200) {
        const { data } = await supabase.from("convergence_cycles").select("run_id,cycle,diverged,expected,actual")
          .in("run_id", ids.slice(i, i + 200)).limit(10000);
        out.push(...(data ?? []));
      }
      setAllCycles(out);
    })();
  }, [runs]);
  const cycleNumbers = useMemo(() => [...new Set(allCycles.map((c) => c.cycle))].sort((a, b) => a - b), [allCycles]);
  const visible = useMemo(
    () => filterByCycles(filterRuns(runs, filters), allCycles, filters.cycle ?? null, filters.divergence ?? "any"),
    [runs, filters, allCycles],
  );
  const deltaByRun = useMemo(() => {
    const m: Record<string, number> = {};
    allCycles.forEach((c) => {
      if (c.diverged && c.expected != null && c.actual != null) m[c.run_id] = (m[c.run_id] ?? 0) + Math.abs(c.actual - c.expected);
    });
    return m;
  }, [allCycles]);
  const trend = useMemo(() => buildTrend(visible, deltaByRun), [visible, deltaByRun]);

  const exportCsv = () => {
    const blob = new Blob([runsToCsv(visible)], { type: "text/csv;charset=utf-8" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = `convergence-runs-${filters.status}-${filters.range}-${format(new Date(), "yyyyMMdd-HHmm")}.csv`;
    a.click();
    URL.revokeObjectURL(a.href);
  };
  const set = (p: Partial<ConvergenceFilters>) => setFilters((f) => ({ ...f, ...p }));

  return (
    <div className="space-y-6 p-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <Button asChild variant="ghost" size="icon" aria-label="Back to Admin Panel">
            <Link to="/admin"><ArrowLeft className="h-4 w-4" /></Link>
          </Button>
          <h1 className="text-3xl font-bold">Convergence Runs</h1>
        </div>
        <div className="flex gap-2">
          <Button variant="outline" onClick={exportCsv} disabled={!visible.length} className="gap-2">
            <Download className="h-4 w-4" /> Export CSV ({visible.length})
          </Button>
          <Button variant="outline" onClick={load} disabled={loading} className="gap-2">
            <RefreshCw className={`h-4 w-4 ${loading ? "animate-spin" : ""}`} /> Refresh
          </Button>
        </div>
      </div>

      <Card>
        <CardContent className="pt-6 space-y-3">
          <div className="flex flex-wrap items-center gap-2" role="group" aria-label="Date range">
            {RANGES.map((r) => (
              <Button key={r.value} size="sm" variant={filters.range === r.value ? "default" : "outline"}
                aria-pressed={filters.range === r.value} onClick={() => set({ range: r.value })}>{r.label}</Button>
            ))}
            {filters.range === "custom" && (
              <div className="flex items-center gap-2">
                <Input type="date" aria-label="From date" className="w-40" value={filters.from ?? ""} onChange={(e) => set({ from: e.target.value || undefined })} />
                <span className="text-muted-foreground">to</span>
                <Input type="date" aria-label="To date" className="w-40" value={filters.to ?? ""} onChange={(e) => set({ to: e.target.value || undefined })} />
              </div>
            )}
          </div>
          <div className="flex flex-wrap items-center gap-2" role="group" aria-label="Result">
            {STATUSES.map((s) => (
              <Button key={s.value} size="sm" variant={filters.status === s.value ? "default" : "outline"}
                aria-pressed={filters.status === s.value} onClick={() => set({ status: s.value })}>{s.label}</Button>
            ))}
            <Select value={filters.cycle == null ? "all" : String(filters.cycle)}
              onValueChange={(v) => set({ cycle: v === "all" ? undefined : Number(v) })}>
              <SelectTrigger className="w-36" aria-label="Cycle number"><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All cycles</SelectItem>
                {cycleNumbers.map((n) => <SelectItem key={n} value={String(n)}>Cycle {n}</SelectItem>)}
              </SelectContent>
            </Select>
            <Select value={filters.divergence ?? "any"} onValueChange={(v) => set({ divergence: v as DivergenceFilter })}>
              <SelectTrigger className="w-44" aria-label="Divergence status"><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="any">Any divergence</SelectItem>
                <SelectItem value="diverged">Counts mismatched</SelectItem>
                <SelectItem value="matched">Counts matched</SelectItem>
              </SelectContent>
            </Select>
            <span className="ml-auto text-sm text-muted-foreground" data-testid="run-count">
              {visible.length} of {runs.length} runs
            </span>
          </div>
        </CardContent>
      </Card>

      {trend.length > 0 && (
        <div className="grid gap-4 lg:grid-cols-2">
          <Card>
            <CardHeader><CardTitle className="text-base">Pass rate over time</CardTitle></CardHeader>
            <CardContent className="h-64">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={trend}>
                  <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
                  <XAxis dataKey="day" tick={{ fontSize: 12, fill: "hsl(var(--muted-foreground))" }} />
                  <YAxis domain={[0, 100]} unit="%" tick={{ fontSize: 12, fill: "hsl(var(--muted-foreground))" }} />
                  <Tooltip contentStyle={{ background: "hsl(var(--popover))", border: "1px solid hsl(var(--border))" }} />
                  <Line type="monotone" dataKey="passRate" name="Pass rate %" stroke="hsl(var(--primary))" strokeWidth={2} dot />
                </LineChart>
              </ResponsiveContainer>
            </CardContent>
          </Card>
          <Card>
            <CardHeader><CardTitle className="text-base">Divergences over time</CardTitle></CardHeader>
            <CardContent className="h-64">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={trend}>
                  <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
                  <XAxis dataKey="day" tick={{ fontSize: 12, fill: "hsl(var(--muted-foreground))" }} />
                  <YAxis allowDecimals={false} tick={{ fontSize: 12, fill: "hsl(var(--muted-foreground))" }} />
                  <Tooltip contentStyle={{ background: "hsl(var(--popover))", border: "1px solid hsl(var(--border))" }} />
                  <Legend />
                  <Bar dataKey="divergedCycles" name="Diverged cycles" fill="hsl(var(--destructive))" />
                  <Bar dataKey="absDelta" name="Rows off (expected vs actual)" fill="hsl(var(--primary))" />
                </BarChart>
              </ResponsiveContainer>
            </CardContent>
          </Card>
        </div>
      )}

      {picked.length > 0 && (
        <div className="flex flex-wrap items-center gap-2 rounded-md border border-border p-3">
          <span className="text-sm">{picked.length} selected</span>
          <Button size="sm" className="gap-2" disabled={picked.length < 2} onClick={() => setPatternIds([...picked])}>
            <Layers className="h-4 w-4" /> Explain recurring patterns
          </Button>
          <Button size="sm" variant="outline" className="gap-2" disabled={picked.length !== 2} onClick={() => setComparing(true)}>
            <Columns2 className="h-4 w-4" /> Compare side by side
          </Button>
          <Button size="sm" variant="ghost" onClick={() => setPicked([])}>Clear</Button>
          <span className="text-xs text-muted-foreground">Pick 2+ runs for patterns, exactly 2 to compare.</span>
        </div>
      )}

      {patternIds && <PatternsPanel runIds={patternIds} runs={runs} onOpenRun={setSelected} onClose={() => setPatternIds(null)} />}

      <Card>
        <CardContent className="pt-6">
          {error ? <p className="text-destructive">{error}</p>
            : loading ? <Loader2 className="mx-auto h-6 w-6 animate-spin text-primary" />
            : visible.length === 0 ? <p className="text-center text-muted-foreground py-8">No runs match these filters.</p>
            : (
              <Table>
                <TableHeader><TableRow>
                  <TableHead className="w-10">
                    <Checkbox aria-label="Select all shown runs"
                      checked={visible.length > 0 && visible.slice(0, 50).every((r) => picked.includes(r.id))}
                      onCheckedChange={(v) => setPicked(v ? visible.slice(0, 50).map((r) => r.id) : [])} />
                  </TableHead>
                  <TableHead>When</TableHead><TableHead>Run</TableHead><TableHead>Result</TableHead>
                  <TableHead>Cycles</TableHead><TableHead>Report</TableHead>
                </TableRow></TableHeader>
                <TableBody>
                  {visible.map((r) => (
                    <TableRow key={r.id} className="cursor-pointer" onClick={() => setSelected(r)}>
                      <TableCell onClick={(e) => e.stopPropagation()}>
                        <Checkbox aria-label={`Select ${r.run_label}`} checked={picked.includes(r.id)} onCheckedChange={() => togglePick(r.id)} />
                      </TableCell>
                      <TableCell className="whitespace-nowrap">{format(new Date(r.created_at), "dd/MM/yyyy HH:mm")}</TableCell>
                      <TableCell>
                        <div className="font-medium">{r.run_label}</div>
                        <div className="text-xs text-muted-foreground">{[r.branch, r.commit_sha?.slice(0, 7)].filter(Boolean).join(" · ")}</div>
                      </TableCell>
                      <TableCell><Badge variant={r.status === "fail" ? "destructive" : "secondary"}>{r.status === "fail" ? "Failed" : "Passed"}</Badge></TableCell>
                      <TableCell>{r.failed_cycles}/{r.total_cycles} diverged</TableCell>
                      <TableCell onClick={(e) => e.stopPropagation()}>
                        {r.summary_html_url
                          ? <a className="inline-flex items-center gap-1 text-primary hover:underline" href={r.summary_html_url} target="_blank" rel="noreferrer">summary.html <ExternalLink className="h-3 w-3" /></a>
                          : <span className="text-muted-foreground">—</span>}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            )}
        </CardContent>
      </Card>

      <AskHistory runs={runs} onOpenRun={setSelected} />

      <ReportSettings />

      <Dialog open={comparing} onOpenChange={setComparing}>
        <DialogContent className="max-w-4xl max-h-[90vh] overflow-y-auto">
          {comparing && picked.length === 2 && (
            <CompareRuns a={runs.find((r) => r.id === picked[0])!} b={runs.find((r) => r.id === picked[1])!} />
          )}
        </DialogContent>
      </Dialog>

      <Sheet open={!!selected} onOpenChange={(o) => !o && setSelected(null)}>
        <SheetContent className="w-full sm:max-w-2xl overflow-y-auto">
          {selected && <RunDetail run={selected} />}
        </SheetContent>
      </Sheet>
    </div>
  );
}

function RunDetail({ run }: { run: Run }) {
  const [cycles, setCycles] = useState<Cycle[]>([]);
  useEffect(() => {
    supabase.from("convergence_cycles").select("cycle,expected,actual,diverged").eq("run_id", run.id).order("cycle")
      .then(({ data }) => setCycles(data ?? []));
  }, [run.id]);

  return (
    <div className="space-y-6">
      <SheetHeader><SheetTitle>{run.run_label}</SheetTitle></SheetHeader>
      <div className="flex flex-wrap gap-2 text-sm">
        <Badge variant={run.status === "fail" ? "destructive" : "secondary"}>{run.status === "fail" ? "Failed" : "Passed"}</Badge>
        {run.summary_html_url && <a className="text-primary hover:underline" href={run.summary_html_url} target="_blank" rel="noreferrer">Open summary.html</a>}
        {run.ci_run_url && <a className="text-primary hover:underline" href={run.ci_run_url} target="_blank" rel="noreferrer">Open CI run</a>}
      </div>
      <Table>
        <TableHeader><TableRow><TableHead>Cycle</TableHead><TableHead>Expected</TableHead><TableHead>Actual</TableHead><TableHead>Delta</TableHead></TableRow></TableHeader>
        <TableBody>
          {cycles.map((c) => (
            <TableRow key={c.cycle} className={c.diverged ? "bg-destructive/10" : ""}>
              <TableCell>{c.cycle}</TableCell><TableCell>{c.expected ?? "—"}</TableCell><TableCell>{c.actual ?? "—"}</TableCell>
              <TableCell className={c.diverged ? "text-destructive font-medium" : ""}>
                {c.expected != null && c.actual != null ? c.actual - c.expected : "—"}
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
      <AiPanel runId={run.id} mode="explain" title="AI explanation" icon={<Sparkles className="h-4 w-4 text-primary" />}
        cta="Explain with AI" hint="Ask AI to explain why the expected and actual counts differ and what to check next." />
      <AiPanel runId={run.id} mode="compare" title="Compare with past runs" icon={<GitCompare className="h-4 w-4 text-primary" />}
        cta="Find recurring patterns" hint="Compare this run with recent failed runs to spot repeating failure patterns." />
    </div>
  );
}

function AiPanel({ runId, mode, title, icon, cta, hint }: {
  runId: string; mode: "explain" | "compare"; title: string; icon: React.ReactNode; cta: string; hint: string;
}) {
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const abortRef = useRef<AbortController | null>(null);

  useEffect(() => {
    setText("");
    supabase.from("convergence_explanations").select("content").eq("run_id", runId).eq("kind", mode)
      .order("created_at", { ascending: false }).limit(1)
      .then(({ data }) => setText(data?.[0]?.content ?? ""));
    return () => abortRef.current?.abort();
  }, [runId, mode]);

  const run = async () => {
    setBusy(true); setErr(null); setText("");
    const ctrl = new AbortController(); abortRef.current = ctrl;
    try {
      const { data: { session } } = await supabase.auth.getSession();
      const res = await fetch(`https://${import.meta.env.VITE_SUPABASE_PROJECT_ID}.supabase.co/functions/v1/explain-convergence-run`, {
        method: "POST", signal: ctrl.signal,
        headers: {
          "Content-Type": "application/json",
          apikey: import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY,
          Authorization: `Bearer ${session?.access_token ?? ""}`,
        },
        body: JSON.stringify({ run_id: runId, mode }),
      });
      if (!res.ok || !res.body) {
        const body = await res.json().catch(() => ({}));
        throw new Error(body.error ?? `Request failed (${res.status})`);
      }
      const reader = res.body.getReader(); const dec = new TextDecoder();
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        setText((t) => t + dec.decode(value, { stream: true }));
      }
    } catch (e) {
      if ((e as Error).name !== "AbortError") setErr((e as Error).message);
    } finally { setBusy(false); }
  };

  return (
    <Card>
      <CardHeader className="flex flex-row items-center justify-between space-y-0">
        <CardTitle className="text-base flex items-center gap-2">{icon} {title}</CardTitle>
        <Button size="sm" onClick={run} disabled={busy} className="gap-2">
          {busy && <Loader2 className="h-4 w-4 animate-spin" />}
          {text ? "Regenerate" : cta}
        </Button>
      </CardHeader>
      <CardContent>
        {err && <p className="text-destructive text-sm mb-2">{err}</p>}
        {text
          ? <div className="whitespace-pre-wrap text-sm leading-relaxed">{text}</div>
          : !busy && <p className="text-sm text-muted-foreground">{hint}</p>}
      </CardContent>
    </Card>
  );
}

/** Renders text, turning `[label](run:<uuid>)` into buttons that open that run. */
function RunLinkedText({ text, runs, onOpenRun }: { text: string; runs: Run[]; onOpenRun: (r: Run) => void }) {
  const parts = text.split(/(\[[^\]]+\]\(run:[0-9a-f-]{36}\))/gi);
  return (
    <div className="whitespace-pre-wrap text-sm leading-relaxed">
      {parts.map((p, i) => {
        const m = p.match(/^\[([^\]]+)\]\(run:([0-9a-f-]{36})\)$/i);
        if (!m) return <span key={i}>{p}</span>;
        const run = runs.find((r) => r.id === m[2]);
        return run
          ? <button key={i} type="button" className="text-primary underline underline-offset-2" onClick={() => onOpenRun(run)}>{m[1]}</button>
          : <span key={i}>{m[1]}</span>;
      })}
    </div>
  );
}

const EXAMPLES = [
  "Which cycle diverges most often in the last 30 days?",
  "Is the pass rate getting better or worse this week?",
  "Which runs lost rows (actual below expected)?",
];

function AskHistory({ runs, onOpenRun }: { runs: Run[]; onOpenRun: (r: Run) => void }) {
  const [question, setQuestion] = useState("");
  const [asked, setAsked] = useState("");
  const [answer, setAnswer] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const abortRef = useRef<AbortController | null>(null);
  useEffect(() => () => abortRef.current?.abort(), []);

  const ask = async (q: string) => {
    const text = q.trim();
    if (text.length < 3 || busy) return;
    setBusy(true); setErr(null); setAnswer(""); setAsked(text);
    const ctrl = new AbortController(); abortRef.current = ctrl;
    try {
      const { data: { session } } = await supabase.auth.getSession();
      const res = await fetch(`https://${import.meta.env.VITE_SUPABASE_PROJECT_ID}.supabase.co/functions/v1/explain-convergence-run`, {
        method: "POST", signal: ctrl.signal,
        headers: {
          "Content-Type": "application/json",
          apikey: import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY,
          Authorization: `Bearer ${session?.access_token ?? ""}`,
        },
        body: JSON.stringify({ mode: "ask", question: text }),
      });
      if (!res.ok || !res.body) {
        const body = await res.json().catch(() => ({}));
        throw new Error(body.error ?? `Request failed (${res.status})`);
      }
      const reader = res.body.getReader(); const dec = new TextDecoder();
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        setAnswer((t) => t + dec.decode(value, { stream: true }));
      }
    } catch (e) {
      if ((e as Error).name !== "AbortError") setErr((e as Error).message);
    } finally { setBusy(false); }
  };

  return (
    <Card>
      <CardHeader><CardTitle className="text-base flex items-center gap-2"><MessageSquare className="h-4 w-4 text-primary" /> Ask about run history</CardTitle></CardHeader>
      <CardContent className="space-y-3">
        <form className="flex flex-col gap-2 sm:flex-row" onSubmit={(e) => { e.preventDefault(); ask(question); }}>
          <Textarea aria-label="Question about run history" rows={2} value={question} maxLength={1000}
            placeholder="e.g. Which cycles keep diverging since last week?"
            onChange={(e) => setQuestion(e.target.value)}
            onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); ask(question); } }} />
          <Button type="submit" disabled={busy || question.trim().length < 3} className="gap-2 sm:self-end">
            {busy && <Loader2 className="h-4 w-4 animate-spin" />} Ask
          </Button>
        </form>
        <div className="flex flex-wrap gap-2">
          {EXAMPLES.map((q) => (
            <Button key={q} type="button" size="sm" variant="outline" disabled={busy}
              onClick={() => { setQuestion(q); ask(q); }}>{q}</Button>
          ))}
        </div>
        {err && <p className="text-destructive text-sm">{err}</p>}
        {asked && (answer || busy) && (
          <div className="rounded-md border border-border p-3 space-y-2">
            <p className="text-xs text-muted-foreground">Q: {asked}</p>
            {answer ? <RunLinkedText text={answer} runs={runs} onOpenRun={onOpenRun} />
              : <p className="text-sm text-muted-foreground">Looking through the runs…</p>}
          </div>
        )}
      </CardContent>
    </Card>
  );
}

function PatternsPanel({ runIds, runs, onOpenRun, onClose }: { runIds: string[]; runs: Run[]; onOpenRun: (r: Run) => void; onClose: () => void }) {
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(true);
  const [err, setErr] = useState<string | null>(null);
  useEffect(() => {
    const ctrl = new AbortController();
    (async () => {
      setText(""); setErr(null); setBusy(true);
      try {
        const { data: { session } } = await supabase.auth.getSession();
        const res = await fetch(`https://${import.meta.env.VITE_SUPABASE_PROJECT_ID}.supabase.co/functions/v1/explain-convergence-run`, {
          method: "POST", signal: ctrl.signal,
          headers: { "Content-Type": "application/json", apikey: import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY, Authorization: `Bearer ${session?.access_token ?? ""}` },
          body: JSON.stringify({ mode: "patterns", run_ids: runIds }),
        });
        if (!res.ok || !res.body) { const b = await res.json().catch(() => ({})); throw new Error(b.error ?? `Request failed (${res.status})`); }
        const reader = res.body.getReader(); const dec = new TextDecoder();
        while (true) { const { done, value } = await reader.read(); if (done) break; setText((t) => t + dec.decode(value, { stream: true })); }
      } catch (e) { if ((e as Error).name !== "AbortError") setErr((e as Error).message); }
      finally { setBusy(false); }
    })();
    return () => ctrl.abort();
  }, [runIds]);
  return (
    <Card>
      <CardHeader className="flex flex-row items-center justify-between space-y-0">
        <CardTitle className="text-base flex items-center gap-2"><Layers className="h-4 w-4 text-primary" /> Recurring patterns across {runIds.length} runs</CardTitle>
        <Button size="sm" variant="ghost" onClick={onClose}>Close</Button>
      </CardHeader>
      <CardContent>
        {err && <p className="text-destructive text-sm">{err}</p>}
        {text ? <RunLinkedText text={text} runs={runs} onOpenRun={onOpenRun} />
          : busy && <p className="text-sm text-muted-foreground flex items-center gap-2"><Loader2 className="h-4 w-4 animate-spin" /> Looking for patterns…</p>}
      </CardContent>
    </Card>
  );
}

function CompareRuns({ a, b }: { a: Run; b: Run }) {
  const [ca, setCa] = useState<Cycle[]>([]);
  const [cb, setCb] = useState<Cycle[]>([]);
  useEffect(() => {
    const q = (id: string) => supabase.from("convergence_cycles").select("cycle,expected,actual,diverged").eq("run_id", id).order("cycle");
    q(a.id).then(({ data }) => setCa(data ?? []));
    q(b.id).then(({ data }) => setCb(data ?? []));
  }, [a.id, b.id]);
  const rows = useMemo(() => compareCycles(ca, cb), [ca, cb]);
  const changed = rows.filter((r) => r.change !== "same").length;
  const cell = (v: number | null | undefined, hi: boolean) =>
    <TableCell className={hi ? "bg-primary/15 font-semibold" : ""}>{v ?? "—"}</TableCell>;
  const head = (r: Run, tag: string) => (
    <div className="space-y-1">
      <div className="text-xs text-muted-foreground">{tag}</div>
      <div className="font-medium">{r.run_label}</div>
      <div className="text-xs text-muted-foreground">{format(new Date(r.created_at), "dd/MM/yyyy HH:mm")}</div>
      <Badge variant={r.status === "fail" ? "destructive" : "secondary"}>{r.status === "fail" ? "Failed" : "Passed"} · {r.failed_cycles}/{r.total_cycles}</Badge>
    </div>
  );
  return (
    <div className="space-y-4">
      <DialogHeader><DialogTitle>Compare runs</DialogTitle></DialogHeader>
      <div className="grid grid-cols-2 gap-4">{head(a, "Run A")}{head(b, "Run B")}</div>
      <p className="text-sm text-muted-foreground">{changed} of {rows.length} cycles changed. Highlighted cells differ between the runs.</p>
      <Table>
        <TableHeader><TableRow>
          <TableHead>Cycle</TableHead><TableHead>A expected</TableHead><TableHead>A actual</TableHead>
          <TableHead>B expected</TableHead><TableHead>B actual</TableHead><TableHead>Change</TableHead>
        </TableRow></TableHeader>
        <TableBody>
          {rows.map((r) => {
            const e = r.change === "expected" || r.change === "both";
            const ac = r.change === "actual" || r.change === "both";
            const label = { same: "No change", expected: "Expected changed", actual: "Actual changed", both: "Both changed",
              status: "Match status changed", "only-a": "Only in A", "only-b": "Only in B" }[r.change];
            return (
              <TableRow key={r.cycle} className={r.change === "same" ? "" : "border-l-2 border-l-primary"}>
                <TableCell>{r.cycle}</TableCell>
                {cell(r.a?.expected, e)}
                <TableCell className={`${ac ? "bg-primary/15 font-semibold" : ""} ${r.a?.diverged ? "text-destructive" : ""}`}>{r.a?.actual ?? "—"}</TableCell>
                {cell(r.b?.expected, e)}
                <TableCell className={`${ac ? "bg-primary/15 font-semibold" : ""} ${r.b?.diverged ? "text-destructive" : ""}`}>{r.b?.actual ?? "—"}</TableCell>
                <TableCell className="text-sm">
                  {label}
                  {r.statusChanged && r.a && r.b && <div className="text-xs text-muted-foreground">{r.a.diverged ? "mismatch" : "match"} → {r.b.diverged ? "mismatch" : "match"}</div>}
                </TableCell>
              </TableRow>
            );
          })}
        </TableBody>
      </Table>
      <p className="text-xs text-muted-foreground">Red actual = that cycle's counts didn't match in that run.</p>
    </div>
  );
}
