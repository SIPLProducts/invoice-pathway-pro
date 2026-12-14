import { Bar, BarChart, CartesianGrid, Line, LineChart, XAxis, YAxis } from "recharts";
import { ChartContainer, ChartLegend, ChartLegendContent, ChartTooltip, ChartTooltipContent } from "@/components/ui/chart";
import { aggregateDashboard } from "@/lib/dashboardData";
import { formatDateDisplay } from "@/lib/formatDate";

const receiptConfig = { DMR: { label: "DMR", color: "hsl(var(--primary))" }, DSR: { label: "DSR", color: "hsl(var(--pending))" }, DER: { label: "DER", color: "hsl(var(--warning))" }, Unknown: { label: "Unknown", color: "hsl(var(--muted-foreground))" } };
const postingConfig = { posted: { label: "Posted", color: "hsl(var(--success))" }, pending: { label: "Pending", color: "hsl(var(--warning))" }, cancelled: { label: "Cancelled", color: "hsl(var(--destructive))" } };
type Summary = ReturnType<typeof aggregateDashboard>;

export function DashboardCharts({ summary }: { summary: Summary }) {
  return <div className="space-y-6">
    <div className="grid min-w-0 grid-cols-1 gap-x-8 gap-y-6 lg:grid-cols-2">
      <section aria-label="Receipts by plant" className="min-w-0 border-y bg-card py-4">
        <div className="mb-5 flex items-center justify-between px-4"><h2 className="font-display text-base font-semibold">Receipts by plant</h2><span className="text-xs text-muted-foreground">Created · by type</span></div>
        <ChartContainer config={receiptConfig} className="h-72 w-full aspect-auto">
          <BarChart accessibilityLayer data={summary.plants} margin={{ left: 0, right: 16, top: 8 }} barSize={28}>
            <CartesianGrid vertical={false} stroke="hsl(var(--border))" />
            <XAxis dataKey="plant" tickLine={false} axisLine={false} tickMargin={10} />
            <YAxis allowDecimals={false} tickLine={false} axisLine={false} width={40} />
            <ChartTooltip content={<ChartTooltipContent />} /><ChartLegend content={<ChartLegendContent />} />
            <Bar dataKey="DMR" fill="var(--color-DMR)" radius={[4, 4, 0, 0]} isAnimationActive={false} />
            <Bar dataKey="DSR" fill="var(--color-DSR)" radius={[4, 4, 0, 0]} isAnimationActive={false} />
            <Bar dataKey="DER" fill="var(--color-DER)" radius={[4, 4, 0, 0]} isAnimationActive={false} />
            {summary.Unknown > 0 && <Bar dataKey="Unknown" fill="var(--color-Unknown)" radius={[4, 4, 0, 0]} isAnimationActive={false} />}
          </BarChart>
        </ChartContainer>
      </section>
      <section aria-label="Posting by process" className="min-w-0 border-y bg-card py-4">
        <div className="mb-5 flex items-center justify-between px-4"><h2 className="font-display text-base font-semibold">Posting by process</h2><span className="text-xs text-muted-foreground">Receipt counts</span></div>
        <ChartContainer config={postingConfig} className="h-72 w-full aspect-auto">
          <BarChart accessibilityLayer data={summary.posting} margin={{ left: 0, right: 16, top: 8 }} barSize={32}>
            <CartesianGrid vertical={false} stroke="hsl(var(--border))" />
            <XAxis dataKey="process" tickLine={false} axisLine={false} tickMargin={10} />
            <YAxis allowDecimals={false} tickLine={false} axisLine={false} width={40} />
            <ChartTooltip content={<ChartTooltipContent />} /><ChartLegend content={<ChartLegendContent />} />
            <Bar dataKey="posted" fill="var(--color-posted)" radius={[4, 4, 0, 0]} isAnimationActive={false} />
            <Bar dataKey="pending" fill="var(--color-pending)" radius={[4, 4, 0, 0]} isAnimationActive={false} />
            <Bar dataKey="cancelled" fill="var(--color-cancelled)" radius={[4, 4, 0, 0]} isAnimationActive={false} />
          </BarChart>
        </ChartContainer>
      </section>
    </div>
    <section aria-label="Receipt creation trend" className="min-w-0 border-y bg-card px-4 py-4">
      <div className="mb-5 flex flex-wrap items-center justify-between gap-2"><h2 className="font-display text-base font-semibold">Receipt creation trend</h2><span className="text-xs text-muted-foreground">Received Date · daily counts</span></div>
      {!summary.dates.length ? <p className="py-12 text-center text-sm text-muted-foreground">No valid Received Dates in this selection.</p> : <ChartContainer config={receiptConfig} className="h-64 w-full aspect-auto">
        <LineChart accessibilityLayer data={summary.dates} margin={{ left: 0, right: 16, top: 8 }}>
          <CartesianGrid vertical={false} stroke="hsl(var(--border))" />
          <XAxis dataKey="date" tickFormatter={value => formatDateDisplay(value).slice(0, 5)} tickLine={false} axisLine={false} tickMargin={10} minTickGap={32} />
          <YAxis allowDecimals={false} tickLine={false} axisLine={false} width={32} />
          <ChartTooltip content={<ChartTooltipContent labelFormatter={label => formatDateDisplay(label)} />} /><ChartLegend content={<ChartLegendContent />} />
          {(["DMR", "DSR", "DER", "Unknown"] as const).filter(key => key !== "Unknown" || summary.Unknown > 0).map(key => <Line key={key} dataKey={key} type="linear" stroke={`var(--color-${key})`} strokeWidth={2} dot={{ r: 3 }} isAnimationActive={false} />)}
        </LineChart>
      </ChartContainer>}
    </section>
  </div>;
}