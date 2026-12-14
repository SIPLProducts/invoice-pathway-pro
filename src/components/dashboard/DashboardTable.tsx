import { useEffect, useMemo, useState } from "react";
import { ArrowDown, ArrowUp, ArrowUpDown, ChevronLeft, ChevronRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { MessageInfo } from "@/components/MessageInfo";
import { InfoIcon } from "@/components/InfoIcon";
import { DASHBOARD_COLUMNS, type DashboardRow, type DashboardSourceRow } from "@/lib/dashboardData";
import { formatDateDisplay } from "@/lib/formatDate";
import { getPath } from "@/lib/getPath";

const compareCells = (a: string | number, b: string | number) => typeof a === "number" && typeof b === "number" ? a - b : String(a).localeCompare(String(b), undefined, { numeric: true });

const COLUMN_EXPLANATIONS: Partial<Record<keyof DashboardRow, string>> = {
  posting: "The SAP result for this receipt: GRN or SES posted, pending, cancelled or not applicable. This is not the approval status.",
  review: "Why this row needs attention, for example a missing material document number or conflicting SAP evidence. It does not change the SAP posting result.",
  approval: "The internal approval workflow: not submitted, pending at its current level, approved or rejected. This is separate from the SAP Posting State.",
};

export function DashboardTable({ rows, unmatched }: { rows: DashboardRow[]; unmatched: DashboardSourceRow[] }) {
  const [page, setPage] = useState(1);
  const [size, setSize] = useState(20);
  const [sort, setSort] = useState<{ key: keyof DashboardRow; ascending: boolean }>({ key: "gateId", ascending: false });
  const sorted = useMemo(() => [...rows].sort((a, b) => (sort.ascending ? 1 : -1) * compareCells(a[sort.key], b[sort.key])), [rows, sort]);
  useEffect(() => setPage(1), [rows, size]);
  const pages = Math.max(1, Math.ceil(rows.length / size));
  const currentPage = Math.min(page, pages);
  const visible = sorted.slice((currentPage - 1) * size, currentPage * size);
  const sortBy = (key: keyof DashboardRow) => { setPage(1); setSort(previous => ({ key, ascending: previous.key === key ? !previous.ascending : true })); };
  return <section aria-label="Complete receipt table" className="dashboard-table glass-card min-w-0 max-w-full border-y bg-card">
    <div className="portal-header-strip flex flex-wrap items-center justify-between gap-3 px-4 py-3">
      <h2 className="font-display text-base font-semibold">Complete receipt table</h2><span className="text-sm">{rows.length.toLocaleString()} matching receipts</span>
    </div>
    <div className="max-w-full overflow-x-auto">
      <table className="w-full text-sm"><thead className="bg-muted/40"><tr>{DASHBOARD_COLUMNS.map(column => <th key={column.key} scope="col" aria-sort={sort.key === column.key ? sort.ascending ? "ascending" : "descending" : "none"} className="whitespace-nowrap border-b px-3 py-2 text-left text-xs font-medium">
        <span className="flex items-center gap-1"><Button variant="ghost" size="sm" className="h-8 gap-1 px-0 text-muted-foreground" aria-label={`Sort by ${column.label}`} onClick={() => sortBy(column.key)}>{column.label}{sort.key === column.key ? sort.ascending ? <ArrowUp className="h-3 w-3" /> : <ArrowDown className="h-3 w-3" /> : <ArrowUpDown className="h-3 w-3" />}</Button>{COLUMN_EXPLANATIONS[column.key] && <InfoIcon label={`${column.label} explained`}><p>{COLUMN_EXPLANATIONS[column.key]}</p></InfoIcon>}</span>
      </th>)}</tr></thead><tbody>
        {visible.map(row => <tr key={row.gateId} className="border-b last:border-0 hover:bg-muted/30">{DASHBOARD_COLUMNS.map(column => <td key={column.key} className="px-3 py-3 align-top">
          <DashboardCell column={column} row={row} />
        </td>)}</tr>)}
        {!rows.length && <tr><td colSpan={DASHBOARD_COLUMNS.length} className="p-10 text-center text-sm text-muted-foreground">No receipts match this selection.</td></tr>}
      </tbody></table>
    </div>
    <div className="flex flex-wrap items-center justify-between gap-3 border-t px-4 py-3">
      <span className="text-xs text-muted-foreground">{rows.length ? `${(currentPage - 1) * size + 1}–${Math.min(currentPage * size, rows.length)} of ${rows.length}` : "0 receipts"}</span>
      <div className="flex flex-wrap items-center gap-2"><Select value={String(size)} onValueChange={value => setSize(Number(value))}><SelectTrigger aria-label="Rows per page" className="h-8 w-28"><SelectValue /></SelectTrigger><SelectContent>{[20, 50, 100].map(value => <SelectItem key={value} value={String(value)}>{value} rows</SelectItem>)}</SelectContent></Select>
        <Button variant="outline" size="icon" className="h-8 w-8" aria-label="Previous table page" title="Previous page" disabled={currentPage === 1} onClick={() => setPage(currentPage - 1)}><ChevronLeft className="h-4 w-4" /></Button>
        <span className="min-w-16 text-center text-xs">{currentPage} / {pages}</span>
        <Button variant="outline" size="icon" className="h-8 w-8" aria-label="Next table page" title="Next page" disabled={currentPage === pages} onClick={() => setPage(currentPage + 1)}><ChevronRight className="h-4 w-4" /></Button>
      </div>
    </div>
    {!!unmatched.length && <UnmatchedDocuments rows={unmatched} />}
  </section>;
}

function DashboardCell({ column, row }: { column: { key: keyof DashboardRow; label: string }; row: DashboardRow }) {
  if (column.key === "gateId") return <span className="whitespace-nowrap font-mono text-xs font-semibold text-primary">{row.gateId}</span>;
  if (column.key === "type") return <Badge variant="outline" className={`dashboard-type-badge dashboard-type-${row.type.toLowerCase()} rounded-md`}>{row.type}</Badge>;
  if (column.key === "posting") {
    const posting = row.posting || "Needs review";
    return <Badge variant="outline" className={`whitespace-nowrap rounded-md ${posting.endsWith("posted") ? "border-success/30 bg-success/10 text-success" : posting.endsWith("pending") ? "border-warning/30 bg-warning/10 text-warning-foreground" : posting === "Cancelled" || posting === "Needs review" ? "border-destructive/30 bg-destructive/10 text-destructive" : "text-muted-foreground"}`}>{posting}</Badge>;
  }
  if (column.key === "approval") {
    const approval = row.approval || "Not submitted";
    return <Badge variant="outline" className={`whitespace-nowrap rounded-md ${approval === "Approved" ? "border-success/30 bg-success/10 text-success" : approval.startsWith("Pending") ? "border-warning/30 bg-warning/10 text-warning-foreground" : approval === "Rejected" ? "border-destructive/30 bg-destructive/10 text-destructive" : "text-muted-foreground"}`}>{approval}</Badge>;
  }
  if (column.key === "review" && row.review) return <div className="w-44"><MessageInfo summary="Needs review"><p>{row.review}</p></MessageInfo></div>;
  const value = column.key === "receivedDate" ? formatDateDisplay(row.receivedDate) : row[column.key];
  return <span className={`block max-w-64 text-xs ${column.key === "remarks" ? "whitespace-normal" : "whitespace-nowrap"}`}>{value === "" ? "—" : value}</span>;
}

function UnmatchedDocuments({ rows }: { rows: DashboardSourceRow[] }) {
  const [page, setPage] = useState(1);
  useEffect(() => setPage(1), [rows]);
  const pages = Math.max(1, Math.ceil(rows.length / 20)), currentPage = Math.min(page, pages);
  const keys = ["GateId", "MaterialDoc", "MaterialDocYear", "ServiceEntrySheet", "PostingDate", "CancelRefDoc", "CancelRefYear"];
  return <div className="border-t">
    <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-4"><h3 className="text-sm font-semibold">Unmatched SAP documents <span className="text-muted-foreground">({rows.length})</span></h3><MessageInfo destructive={false} summary="Not included in receipt totals"><p>These documents have no exact matching Gate ID in the configured All DMR results for this plant.</p></MessageInfo></div>
    <div className="max-w-full overflow-x-auto"><table className="w-full text-xs"><thead className="bg-muted/40"><tr>{keys.map(key => <th key={key} className="whitespace-nowrap px-4 py-2 text-left font-medium">{key.replace(/([a-z])([A-Z])/g, "$1 $2")}</th>)}</tr></thead><tbody>{rows.slice((currentPage - 1) * 20, currentPage * 20).map((row, index) => <tr key={JSON.stringify([currentPage, index])} className="border-b last:border-0">{keys.map(key => <td key={key} className="whitespace-nowrap px-4 py-3">{key === "PostingDate" ? formatDateDisplay(getPath(row, key)) : String(getPath(row, key) ?? "") || "—"}</td>)}</tr>)}</tbody></table></div>
    <div className="flex items-center justify-end gap-2 px-4 py-3"><Button variant="outline" size="icon" className="h-8 w-8" aria-label="Previous unmatched page" disabled={currentPage === 1} onClick={() => setPage(currentPage - 1)}><ChevronLeft className="h-4 w-4" /></Button><span className="text-xs">{currentPage} / {pages}</span><Button variant="outline" size="icon" className="h-8 w-8" aria-label="Next unmatched page" disabled={currentPage === pages} onClick={() => setPage(currentPage + 1)}><ChevronRight className="h-4 w-4" /></Button></div>
  </div>;
}