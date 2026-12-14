import { useMemo, useState } from "react";
import { AlertCircle, ArrowRight, Ban, Building2, ClipboardList, FileQuestion, FileText, Layers, Loader2, PackageCheck, RefreshCw, Search, X } from "lucide-react";
import { PageHeader } from "@/components/PageHeader";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { FileActionButton } from "@/components/ui/file-action-button";
import { CheckboxMultiSelect } from "@/components/CheckboxMultiSelect";
import { MessageInfo } from "@/components/MessageInfo";
import { DashboardCharts } from "@/components/dashboard/DashboardCharts";
import { DashboardTable } from "@/components/dashboard/DashboardTable";
import { useDashboardData } from "@/hooks/useDashboardData";
import { aggregateDashboard, filterDashboardRows, filterDashboardUnmatched } from "@/lib/dashboardData";
import { exportDashboardExcel } from "@/lib/dashboardExport";
import { selectedScopePlants, workspacePlantLabel } from "@/lib/userScope";

const receiptTypes = ["DMR", "DSR", "DER", "Unknown"];

export default function Dashboard() {
  const data = useDashboardData();
  const [types, setTypes] = useState<string[]>([]);
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [search, setSearch] = useState("");
  const dateError = !!from && !!to && from > to;
  const filtered = useMemo(() => filterDashboardRows(data.rows, { types, from, to, search }), [data.rows, types, from, to, search]);
  const unmatched = useMemo(() => filterDashboardUnmatched(data.unmatched, { types, from, to, search }), [data.unmatched, types, from, to, search]);
  const summary = useMemo(() => aggregateDashboard(filtered), [filtered]);
  const unavailable = data.loading || data.errors.length > 0 || dateError;
  const tiles = [
    { label: "Total receipts", value: summary.total, icon: Layers, tone: "dashboard-total", detail: "All receipt types" },
    { label: "DMR created", value: summary.DMR, icon: FileText, tone: "dashboard-dmr", detail: "Goods receipt · GRN" },
    { label: "DSR created", value: summary.DSR, icon: ClipboardList, tone: "dashboard-dsr", detail: "Service receipt · SES" },
    { label: "DER created", value: summary.DER, icon: ClipboardList, tone: "dashboard-der", detail: "Expense receipt" },
  ];
  return <div className="operations-dashboard min-w-0 max-w-full space-y-5">
    <PageHeader title="Operations Dashboard" actions={<>
      <Button variant="outline" size="sm" disabled={data.loading} onClick={data.refresh}><RefreshCw className={`h-4 w-4 ${data.loading ? "animate-spin motion-reduce:animate-none" : ""}`} />Refresh</Button>
      <FileActionButton size="sm" label="Export Excel" disabled={unavailable || (!filtered.length && !unmatched.length)} onAction={() => exportDashboardExcel(filtered, unmatched)} />
    </>} />
    <section aria-label="Dashboard filters" className="dashboard-filter-band glass-card border-y px-4 py-4">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b pb-3 text-xs text-muted-foreground"><span className="flex min-w-0 items-center gap-2"><Building2 className="h-4 w-4 shrink-0 text-primary" /><span className="break-words font-medium text-foreground">Plant {selectedScopePlants(data.scope).map(workspacePlantLabel).join(", ") || "—"}</span><span className="hidden sm:inline">/</span><span>{data.scope?.role?.name ?? "—"}</span></span><span>{data.updated ? `Updated ${data.updated.toLocaleTimeString()}` : "All DMR · All Mat Doc"}</span></div>
      <div className="mt-3 grid min-w-0 grid-cols-1 items-end gap-3 sm:grid-cols-2 md:grid-cols-4 xl:grid-cols-[minmax(180px,1fr)_minmax(160px,1fr)_minmax(160px,1fr)_minmax(220px,1.4fr)_auto]">
        <div className="min-w-0"><Label className="mb-1 block text-xs">Receipt type</Label><CheckboxMultiSelect label="Receipt type" placeholder="All receipt types" options={receiptTypes.map(value => ({ value, label: value }))} value={types} onChange={setTypes} /></div>
        <div className="min-w-0"><Label htmlFor="dashboard-from" className="mb-1 block text-xs">Received from</Label><Input id="dashboard-from" type="date" value={from} max={to || undefined} aria-invalid={dateError} onChange={event => setFrom(event.target.value)} /></div>
        <div className="min-w-0"><Label htmlFor="dashboard-to" className="mb-1 block text-xs">Received to</Label><Input id="dashboard-to" type="date" value={to} min={from || undefined} aria-invalid={dateError} onChange={event => setTo(event.target.value)} /></div>
        <div className="min-w-0"><Label htmlFor="dashboard-search" className="mb-1 block text-xs">Search receipts</Label><div className="relative"><Search className="absolute left-3 top-3 h-4 w-4 text-muted-foreground" /><Input id="dashboard-search" value={search} onChange={event => setSearch(event.target.value)} placeholder="Gate ID, vendor, invoice…" className="pl-9 pr-9" />{search && <Button variant="ghost" size="icon" className="absolute right-0 top-1 h-8 w-8" aria-label="Clear dashboard search" onClick={() => setSearch("")}><X className="h-4 w-4" /></Button>}</div></div>
        <Button variant="ghost" size="sm" className="justify-self-end sm:col-span-2 md:col-span-4 xl:col-span-1" disabled={!types.length && !from && !to && !search} onClick={() => { setTypes([]); setFrom(""); setTo(""); setSearch(""); }}><X className="h-4 w-4" />Reset filters</Button>
      </div>
      {dateError && <p role="alert" className="mt-3 text-sm text-destructive">Received from must be on or before Received to.</p>}
    </section>
    <div className="grid grid-cols-2 gap-3 md:grid-cols-4">{tiles.map(tile => <div key={tile.label} className={`dashboard-stat ${tile.tone} min-w-0 rounded-[8px] p-4`}>
      <div className="flex items-center justify-between gap-2"><span className="text-sm font-semibold">{tile.label}</span><span className="dashboard-stat-icon flex h-10 w-10 shrink-0 items-center justify-center rounded-[8px]"><tile.icon className="h-5 w-5" /></span></div>
      <p aria-label={tile.label} className="my-2 font-display text-3xl font-bold tabular-nums">{unavailable ? "—" : tile.value.toLocaleString()}</p><p className="dashboard-stat-detail text-xs">{tile.detail}</p>
    </div>)}</div>
    <section aria-label="Posting totals" className="dashboard-posting-band glass-card border-y bg-card">
      <div className="grid grid-cols-1 divide-y md:grid-cols-2 md:divide-x md:divide-y-0">
        {[{ name: "DMR", target: "GRN", posted: summary.grnPosted, pending: summary.grnPending }, { name: "DSR", target: "SES", posted: summary.sesPosted, pending: summary.sesPending }].map(process => <div key={process.name} className="flex flex-wrap items-center gap-x-6 gap-y-3 px-4 py-4">
          <div className="mr-auto flex items-center gap-2"><PackageCheck className="h-5 w-5 text-primary" /><span className="text-sm font-semibold">{process.name}</span><ArrowRight className="h-3 w-3 text-muted-foreground" /><span className="text-sm font-semibold">{process.target}</span></div>
          <div><p className="text-xs text-muted-foreground">Posted</p><p aria-label={`${process.target} posted`} className="dashboard-posted-text text-3xl font-bold tabular-nums">{unavailable ? "—" : process.posted}</p></div>
          <div><p className="text-xs text-muted-foreground">Pending</p><p aria-label={`${process.target} pending`} className="dashboard-pending-text text-3xl font-bold tabular-nums">{unavailable ? "—" : process.pending}</p></div>
        </div>)}
      </div>
      <div className="flex flex-wrap items-center gap-x-6 gap-y-2 border-t px-4 py-3 text-xs">{[{ label: "Cancelled", value: summary.cancelled, icon: Ban }, { label: "Unknown type", value: summary.Unknown, icon: FileQuestion }, { label: "Needs review", value: summary.review, icon: AlertCircle }].map(item => <span key={item.label} className="flex items-center gap-2"><item.icon className="h-3.5 w-3.5 text-muted-foreground" /><span className="text-muted-foreground">{item.label}</span><strong aria-label={item.label} className="tabular-nums">{unavailable ? "—" : item.value}</strong></span>)}<div className="ml-auto"><MessageInfo destructive={false} summary="Pending SAP posting"><p>Pending counts only OPEN DMRs awaiting GRN and OPEN DSRs awaiting SES. Cancelled receipts and conflicting SAP evidence are separate; these are not approval counts.</p></MessageInfo></div></div>
    </section>
    {data.loading ? <div role="status" className="flex items-center justify-center gap-2 py-16 text-sm text-muted-foreground"><Loader2 className="h-5 w-5 animate-spin motion-reduce:animate-none" />Loading dashboard…</div> : data.errors.length ? <section className="glass-card border-y bg-card p-5"><MessageInfo summary="Dashboard data unavailable"><div className="space-y-2">{data.errors.map(error => <p key={error}>{error}</p>)}</div></MessageInfo><Button variant="outline" size="sm" className="mt-3" onClick={data.refresh}><RefreshCw className="h-4 w-4" />Retry dashboard</Button></section> : !dateError && <>
      {filtered.length > 0 ? <DashboardCharts summary={summary} /> : <p role="status" className="border-y py-8 text-center text-sm text-muted-foreground">{data.rows.length ? "No receipts match the selected filters." : "No receipts returned for the selected plant."}</p>}
      <DashboardTable rows={filtered} unmatched={unmatched} />
    </>}
  </div>;
}