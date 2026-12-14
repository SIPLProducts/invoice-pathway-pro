import { useId } from "react";
import { Bar, BarChart, CartesianGrid, LabelList, Line, LineChart, XAxis, YAxis } from "recharts";
import { ChartContainer, ChartTooltip, ChartTooltipContent } from "@/components/ui/chart";
import { aggregateDashboard } from "@/lib/dashboardData";
import { formatDateDisplay } from "@/lib/formatDate";

const receiptConfig = { DMR: { label: "DMR", color: "hsl(var(--dashboard-teal))" }, DSR: { label: "DSR", color: "hsl(var(--dashboard-violet))" }, DER: { label: "DER", color: "hsl(var(--dashboard-amber))" }, Unknown: { label: "Unknown", color: "hsl(var(--muted-foreground))" } };
const postingConfig = { posted: { label: "Posted", color: "hsl(var(--dashboard-green))" }, pending: { label: "Pending", color: "hsl(var(--dashboard-amber))" }, cancelled: { label: "Cancelled", color: "hsl(var(--dashboard-red))" } };
type Summary = ReturnType<typeof aggregateDashboard>;
type SeriesConfig = Record<string, { label: string; color: string }>;

function barGradients(id: string, config: SeriesConfig) {
  return <defs>{Object.entries(config).map(([key, series]) => <linearGradient key={key} id={`${id}-${key}`} x1="0" y1="0" x2="0" y2="1">
    <stop offset="0%" stopColor={series.color} stopOpacity={0.55} /><stop offset="48%" stopColor={series.color} stopOpacity={0.85} /><stop offset="100%" stopColor={series.color} />
  </linearGradient>)}</defs>;
}

function SeriesLegend({ config }: { config: SeriesConfig }) {
  return <div className="flex flex-wrap items-center justify-center gap-4 pt-3 text-xs">{Object.entries(config).map(([key, series]) => <span key={key} className="flex items-center gap-1.5"><svg width="10" height="10" aria-hidden="true"><rect width="10" height="10" rx="2" fill={series.color} /></svg>{series.label}</span>)}</div>;
}

export function DashboardCharts({ summary }: { summary: Summary }) {
  const id = useId().replace(/:/g, "");
  const receiptKeys = (["DMR", "DSR", "DER", "Unknown"] as const).filter(key => key !== "Unknown" || summary.Unknown > 0);
  return <div className="space-y-6">
    <div className="grid min-w-0 grid-cols-1 gap-x-6 gap-y-6 lg:grid-cols-2">
      <section aria-label="Receipts by plant" className="dashboard-plant-chart min-w-0 border-y px-4 py-4">
        <div className="dashboard-chart-heading mb-4 flex flex-wrap items-center justify-between gap-2"><h2 className="font-display text-base font-semibold">Receipts by plant</h2><span className="text-xs text-muted-foreground">Created · by type</span></div>
        <ChartContainer config={receiptConfig} className="h-80 w-full aspect-auto">
          <BarChart accessibilityLayer layout="vertical" data={summary.plants} margin={{ left: 0, right: 36, top: 12, bottom: 0 }} barSize={16} barGap={5}>
            {barGradients(`${id}-receipt`, receiptConfig)}
            <CartesianGrid horizontal={false} stroke="hsl(var(--border))" strokeDasharray="3 4" />
            <XAxis type="number" allowDecimals={false} domain={[0, "auto"]} tickLine={false} axisLine={false} tickMargin={8} />
            <YAxis type="category" dataKey="plant" tickLine={false} axisLine={false} width={56} />
            <ChartTooltip cursor={false} content={<ChartTooltipContent />} />
            {receiptKeys.map(key => <Bar key={key} dataKey={key} fill={`url(#${id}-receipt-${key})`} radius={[8, 8, 8, 8]} background={{ className: "dashboard-bar-track", radius: 8 }} isAnimationActive={false}>
              <LabelList dataKey={key} position="right" className="dashboard-bar-count" />
            </Bar>)}
          </BarChart>
        </ChartContainer><SeriesLegend config={Object.fromEntries(receiptKeys.map(key => [key, receiptConfig[key]]))} />
      </section>
      <section aria-label="Posting by process" className="dashboard-process-chart min-w-0 border-y px-4 py-4">
        <div className="dashboard-chart-heading mb-4 flex flex-wrap items-center justify-between gap-2"><h2 className="font-display text-base font-semibold">Posting by process</h2><span className="text-xs text-muted-foreground">Receipt counts</span></div>
        <ChartContainer config={postingConfig} className="h-80 w-full aspect-auto">
          <BarChart accessibilityLayer layout="vertical" data={summary.posting} margin={{ left: 0, right: 36, top: 12, bottom: 0 }} barSize={20} barGap={8}>
            {barGradients(`${id}-posting`, postingConfig)}
            <CartesianGrid horizontal={false} stroke="hsl(var(--border))" strokeDasharray="3 4" />
            <XAxis type="number" allowDecimals={false} domain={[0, "auto"]} tickLine={false} axisLine={false} tickMargin={8} />
            <YAxis type="category" dataKey="process" tickLine={false} axisLine={false} width={56} />
            <ChartTooltip cursor={false} content={<ChartTooltipContent />} />
            {(["posted", "pending", "cancelled"] as const).map(key => <Bar key={key} dataKey={key} fill={`url(#${id}-posting-${key})`} radius={[10, 10, 10, 10]} background={{ className: "dashboard-bar-track", radius: 10 }} isAnimationActive={false}>
              <LabelList dataKey={key} position="right" className="dashboard-bar-count" />
            </Bar>)}
          </BarChart>
        </ChartContainer><SeriesLegend config={postingConfig} />
      </section>
    </div>
    <section aria-label="Receipt creation trend" className="dashboard-trend-chart min-w-0 border-y px-4 py-4">
      <div className="dashboard-chart-heading mb-5 flex flex-wrap items-center justify-between gap-2"><h2 className="font-display text-base font-semibold">Receipt creation trend</h2><span className="text-xs text-muted-foreground">Received Date · daily counts</span></div>
      {!summary.dates.length ? <p className="py-12 text-center text-sm text-muted-foreground">No valid Received Dates in this selection.</p> : <ChartContainer config={receiptConfig} className="h-64 w-full aspect-auto">
        <LineChart accessibilityLayer data={summary.dates} margin={{ left: 0, right: 16, top: 8 }}>
          <CartesianGrid vertical={false} stroke="hsl(var(--border))" strokeDasharray="3 4" />
          <XAxis dataKey="date" tickFormatter={value => formatDateDisplay(value).slice(0, 5)} tickLine={false} axisLine={false} tickMargin={10} minTickGap={32} />
          <YAxis domain={[0, "auto"]} allowDecimals={false} tickLine={false} axisLine={false} width={32} />
          <ChartTooltip content={<ChartTooltipContent labelFormatter={label => formatDateDisplay(label)} />} />
          {receiptKeys.map(key => <Line key={key} dataKey={key} type="linear" stroke={`var(--color-${key})`} strokeWidth={3} dot={{ r: 3, fill: `var(--color-${key})` }} isAnimationActive={false} />)}
        </LineChart>
      </ChartContainer>}
      {!!summary.dates.length && <SeriesLegend config={Object.fromEntries(receiptKeys.map(key => [key, receiptConfig[key]]))} />}
    </section>
  </div>;
}
