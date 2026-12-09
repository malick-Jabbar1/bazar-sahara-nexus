interface ProfitMetricsProps { metrics: Array<{ label: string; value: string }> }
export function ProfitMetrics({ metrics }: ProfitMetricsProps) {
  return <dl className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4 border-y border-border py-5">
    {metrics.map(metric => <div key={metric.label} className="min-w-0 space-y-2">
      <dt className="text-sm text-muted-foreground">{metric.label}</dt>
      <dd className="text-2xl font-semibold break-words tabular-nums">{metric.value}</dd>
    </div>)}
  </dl>;
}
