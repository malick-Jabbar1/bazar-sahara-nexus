import { useEffect, useMemo, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Sheet, SheetContent, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { ArrowLeft, ExternalLink, Loader2, RefreshCw, Sparkles } from "lucide-react";
import { format } from "date-fns";
import {
  ConvergenceFilters, RangePreset, StatusFilter, filterRuns, loadFilters, saveFilters,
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

  const load = async () => {
    setLoading(true); setError(null);
    const { data, error } = await supabase.from("convergence_runs")
      .select("id,created_at,run_label,branch,commit_sha,ci_run_url,summary_html_url,status,total_cycles,failed_cycles")
      .order("created_at", { ascending: false }).limit(1000);
    if (error) setError(error.message); else setRuns(data ?? []);
    setLoading(false);
  };
  useEffect(() => { load(); }, []);
  useEffect(() => { saveFilters(filters); }, [filters]);

  const visible = useMemo(() => filterRuns(runs, filters), [runs, filters]);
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
        <Button variant="outline" onClick={load} disabled={loading} className="gap-2">
          <RefreshCw className={`h-4 w-4 ${loading ? "animate-spin" : ""}`} /> Refresh
        </Button>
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
            <span className="ml-auto text-sm text-muted-foreground" data-testid="run-count">
              {visible.length} of {runs.length} runs
            </span>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardContent className="pt-6">
          {error ? <p className="text-destructive">{error}</p>
            : loading ? <Loader2 className="mx-auto h-6 w-6 animate-spin text-primary" />
            : visible.length === 0 ? <p className="text-center text-muted-foreground py-8">No runs match these filters.</p>
            : (
              <Table>
                <TableHeader><TableRow>
                  <TableHead>When</TableHead><TableHead>Run</TableHead><TableHead>Result</TableHead>
                  <TableHead>Cycles</TableHead><TableHead>Report</TableHead>
                </TableRow></TableHeader>
                <TableBody>
                  {visible.map((r) => (
                    <TableRow key={r.id} className="cursor-pointer" onClick={() => setSelected(r)}>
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
  const [explanation, setExplanation] = useState("");
  const [explaining, setExplaining] = useState(false);
  const [aiError, setAiError] = useState<string | null>(null);
  const abortRef = useRef<AbortController | null>(null);

  useEffect(() => {
    supabase.from("convergence_cycles").select("cycle,expected,actual,diverged").eq("run_id", run.id).order("cycle")
      .then(({ data }) => setCycles(data ?? []));
    supabase.from("convergence_explanations").select("content").eq("run_id", run.id)
      .order("created_at", { ascending: false }).limit(1)
      .then(({ data }) => setExplanation(data?.[0]?.content ?? ""));
    return () => abortRef.current?.abort();
  }, [run.id]);

  const explain = async () => {
    setExplaining(true); setAiError(null); setExplanation("");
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
        body: JSON.stringify({ run_id: run.id }),
      });
      if (!res.ok || !res.body) {
        const body = await res.json().catch(() => ({}));
        throw new Error(body.error ?? `Request failed (${res.status})`);
      }
      const reader = res.body.getReader(); const dec = new TextDecoder();
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        setExplanation((t) => t + dec.decode(value, { stream: true }));
      }
    } catch (e) {
      if ((e as Error).name !== "AbortError") setAiError((e as Error).message);
    } finally { setExplaining(false); }
  };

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
      <Card>
        <CardHeader className="flex flex-row items-center justify-between space-y-0">
          <CardTitle className="text-base flex items-center gap-2"><Sparkles className="h-4 w-4 text-primary" /> AI explanation</CardTitle>
          <Button size="sm" onClick={explain} disabled={explaining} className="gap-2">
            {explaining && <Loader2 className="h-4 w-4 animate-spin" />}
            {explanation ? "Regenerate" : "Explain with AI"}
          </Button>
        </CardHeader>
        <CardContent>
          {aiError && <p className="text-destructive text-sm mb-2">{aiError}</p>}
          {explanation
            ? <div className="whitespace-pre-wrap text-sm leading-relaxed">{explanation}</div>
            : !explaining && <p className="text-sm text-muted-foreground">Ask AI to explain why the expected and actual counts differ and what to check next.</p>}
        </CardContent>
      </Card>
    </div>
  );
}
