import { useSearchParams } from 'react-router-dom';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { partyMatches, type ReportParty } from '@/lib/reportFilters';
export function useReportParams() {
  const [params, setParams] = useSearchParams();
  const set = (key: string, value: string) => setParams(prev => { const next = new URLSearchParams(prev); if (value) next.set(key, value); else next.delete(key); return next; }, { replace: true });
  const clearDates = () => setParams(prev => { const next = new URLSearchParams(prev); next.delete('from'); next.delete('to'); return next; }, { replace: true });
  return { params, set, clearDates };
}
export function PartyFilter({ kind, parties, extra }: { kind: 'Customer' | 'Supplier'; parties: ReportParty[]; extra?: { id: string; name: string } }) {
  const { params, set } = useReportParams(); const key = kind.toLowerCase();
  const search = params.get(`${key}-search`) || ''; const selected = params.get(key) || 'all';
  const options = parties.filter(p => partyMatches(p, search) || p.id === selected);
  return <div className="grid gap-2 sm:grid-cols-2 min-w-0">
    <Input aria-label={`Search ${key} by name or phone`} placeholder={`Search ${key} name or phone…`} value={search} onChange={e => set(`${key}-search`, e.target.value)} />
    <select aria-label={`Select ${key}`} className="h-10 w-full min-w-0 rounded-md border border-input bg-background px-3 text-sm" value={selected} onChange={e => set(key, e.target.value === 'all' ? '' : e.target.value)}>
      <option value="all">All {key}s</option>{extra && <option value={extra.id}>{extra.name}</option>}{options.map(p => <option key={p.id} value={p.id}>{p.name}{p.phone ? ` · ${p.phone}` : ''}</option>)}
    </select>
    {search && !parties.some(p => partyMatches(p, search)) && <p className="text-sm text-muted-foreground">No matching {key}s. Clear search to see all.</p>}
  </div>;
}
export function ReportDates({ onClear }: { onClear?: () => void } = {}) {
  const { params, set, clearDates } = useReportParams(); const from = params.get('from') || ''; const to = params.get('to') || '';
  return <div className="flex flex-wrap items-end gap-3"><label className="text-sm min-w-0">From date<Input type="date" aria-label="Report from date" value={from} onChange={e => set('from', e.target.value)} /></label><label className="text-sm min-w-0">To date<Input type="date" aria-label="Report to date" value={to} onChange={e => set('to', e.target.value)} /></label><Button variant="outline" onClick={onClear || clearDates}>All dates</Button>{from && to && from > to && <p role="alert" className="text-sm text-destructive">From date must not be after To date.</p>}</div>;
}
