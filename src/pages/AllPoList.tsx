import { Fragment, useMemo, useState } from "react";
import { AlertCircle, ChevronDown, ChevronRight, ListTree, Loader2, RefreshCw, Search, X } from "lucide-react";
import { PageHeader } from "@/components/PageHeader";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useAllPoList } from "@/hooks/useAllPoList";
import { ALL_PO_LIST_CONFIG, filterPoGroups, groupPoItems, poItemKey } from "@/lib/allPoList";
import { getPath } from "@/lib/getPath";

export default function AllPoList() {
  const { rows, api, loading, error, lastFetched, refresh } = useAllPoList();
  const [search, setSearch] = useState("");
  const [expanded, setExpanded] = useState<Set<string>>(new Set());
  const groups = useMemo(() => groupPoItems(rows), [rows]);
  const visible = useMemo(() => filterPoGroups(groups, search), [groups, search]);
  const recordCount = visible.reduce((total, group) => total + group.rows.length, 0);
  const columns = (api?.responseHeaderFields ?? ALL_PO_LIST_CONFIG.responseHeaderFields ?? []).filter((field) => field.showInTable !== false && field.key !== "PoNumber");
  const toggle = (po: string) => setExpanded((current) => { const next = new Set(current); if (next.has(po)) next.delete(po); else next.add(po); return next; });

  return <div className="min-w-0 space-y-4">
    <PageHeader title="All Po List" actions={<Button variant="outline" size="sm" disabled={loading} onClick={() => void refresh()}><RefreshCw className={`h-4 w-4 ${loading ? "animate-spin motion-reduce:animate-none" : ""}`} />Refresh</Button>} />
    <section className="glass-card min-w-0 max-w-full border-y bg-card">
      <div className="portal-header-strip flex flex-wrap items-center justify-between gap-3 border-b px-4 py-3">
        <h2 className="flex items-center gap-2 text-sm font-semibold"><ListTree className="h-4 w-4" />Purchase Orders</h2>
        <div className="flex w-full min-w-0 flex-wrap items-center gap-3 sm:w-auto sm:justify-end">
          {(!loading && !error || lastFetched) && <div className="min-w-0 max-w-full text-xs sm:text-right">
            {!loading && !error && <p>{visible.length} POs · {recordCount} item records{search.trim() ? ` · ${groups.length} total POs` : ""}</p>}
            {lastFetched && <p className="mt-1">Updated {lastFetched.toLocaleTimeString()}</p>}
          </div>}
          <div className="relative w-full min-w-0 sm:w-72">
            <Search className="absolute left-3 top-3 h-4 w-4 text-muted-foreground" />
            <Input aria-label="Search PO Number" placeholder="Search PO Number" value={search} onChange={(event) => setSearch(event.target.value)} className="pl-9 pr-10 text-foreground" />
            {search && <Button size="icon" variant="ghost" aria-label="Clear PO search" title="Clear PO search" className="absolute right-1 top-1 h-8 w-8" onClick={() => setSearch("")}><X className="h-4 w-4" /></Button>}
          </div>
        </div>
      </div>
      {loading ? <div role="status" className="flex items-center justify-center gap-2 p-10 text-sm text-muted-foreground"><Loader2 className="h-5 w-5 animate-spin motion-reduce:animate-none" />Loading purchase orders…</div>
        : error ? <div role="alert" className="space-y-3 p-5"><p className="flex items-start gap-2 break-words text-sm text-destructive"><AlertCircle className="h-4 w-4 shrink-0" />{error}</p><Button size="sm" variant="outline" onClick={() => void refresh()}><RefreshCw className="h-4 w-4" />Retry</Button></div>
        : !visible.length ? <div className="p-10 text-center text-sm text-muted-foreground">{search.trim() ? "No purchase orders match your search." : "No purchase orders found."}</div>
        : <div className="max-w-full"><table className="w-full table-fixed text-sm" aria-label="Purchase order summary">
          <thead><tr className="border-b bg-muted/40 text-left text-xs text-muted-foreground"><th className="w-12 px-2 py-2"><span className="sr-only">Details</span></th><th className="w-2/5 px-2 py-2 font-medium">PO Number</th><th className="px-2 py-2 text-right font-medium">Item Records</th><th className="px-2 py-2 text-right font-medium">Unique Gate IDs</th></tr></thead>
          <tbody>{visible.map((group) => <Fragment key={group.poNumber}>
            <tr className="border-b transition-colors hover:bg-muted/30">
              <td className="px-2 py-2"><Button variant="ghost" size="icon" className="h-8 w-8" aria-label={`${expanded.has(group.poNumber) ? "Collapse" : "Expand"} PO ${group.poNumber || "blank"}`} title={expanded.has(group.poNumber) ? "Collapse items" : "Expand items"} aria-expanded={expanded.has(group.poNumber)} onClick={() => toggle(group.poNumber)}>{expanded.has(group.poNumber) ? <ChevronDown className="h-4 w-4" /> : <ChevronRight className="h-4 w-4" />}</Button></td>
              <th scope="row" className="break-all px-2 py-2 text-left font-mono text-xs font-semibold text-primary">{group.poNumber}</th>
              <td className="px-2 py-2 text-right font-semibold tabular-nums">{group.rows.length}</td>
              <td className="px-2 py-2 text-right tabular-nums">{group.gateCount}</td>
            </tr>
            {expanded.has(group.poNumber) && <tr><td colSpan={4} className="border-b bg-muted/10 p-0">
              <div className="max-w-full overflow-x-auto scrollbar-thin">
              <table className="w-full text-xs" aria-label={`Items for PO ${group.poNumber}`}><thead><tr className="border-b bg-muted/40 text-left text-muted-foreground">{columns.map((column) => <th key={column.key} className={`whitespace-nowrap px-3 py-2 font-medium ${column.align === "right" ? "text-right" : ""}`}>{column.label}</th>)}</tr></thead>
                <tbody>{group.rows.map((row, index) => <tr key={`${poItemKey(row)}:${index}`} className="border-b last:border-0 hover:bg-muted/30">{columns.map((column) => <td key={column.key} className={`whitespace-nowrap px-3 py-2 ${column.align === "right" ? "text-right tabular-nums" : ""} ${["GateId", "PoItem", "ItemNo", "Material"].includes(column.key) ? "font-mono" : ""}`}>{String(getPath(row, column.key) ?? "")}</td>)}</tr>)}</tbody>
              </table>
              </div>
            </td></tr>}
          </Fragment>)}</tbody>
        </table></div>}
    </section>
  </div>;
}