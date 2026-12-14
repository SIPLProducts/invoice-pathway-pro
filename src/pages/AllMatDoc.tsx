import { useMemo, useState } from "react";
import { Loader2, RefreshCw, Search, X, AlertCircle, Filter } from "lucide-react";
import { PageHeader } from "@/components/PageHeader";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Checkbox } from "@/components/ui/checkbox";
import { useMaterialDocuments } from "@/hooks/useMaterialDocuments";
import { MATERIAL_DOCUMENT_APIS, materialDocumentKey } from "@/lib/materialDocuments";
import { mergeColumnsWithData } from "@/lib/sapApiSchemas";
import { getPath } from "@/lib/getPath";

export default function AllMatDoc() {
  const { rows, loading, error, gateId, mode, selectMode, lastFetched, load, refresh } = useMaterialDocuments();
  const [input, setInput] = useState("");
  const [search, setSearch] = useState("");
  const columns = useMemo(() => mergeColumnsWithData((MATERIAL_DOCUMENT_APIS[0]?.responseHeaderFields ?? []).map((f) => ({ header: f.label, path: f.key })), rows), [rows]);
  const filtered = useMemo(() => rows.filter((row) => columns.some((c) => String(getPath(row, c.path) ?? "").toLowerCase().includes(search.trim().toLowerCase()))), [rows, search, columns]);
  const gates = useMemo(() => [...new Set(rows.map((r) => String(getPath(r, "GateId") ?? "")).filter(Boolean))], [rows]);
  return (
    <div className="min-w-0 space-y-4">
      <PageHeader title={mode === "all" ? "All Mat Doc" : "View Specific Mat Doc"} actions={<><div className="flex flex-wrap items-center gap-4">{([['all', 'All Mat Doc'], ['specific', 'View Specific Doc']] as const).map(([value, label]) => <div key={value} className="flex items-center gap-2"><Checkbox id={`mat-mode-${value}`} aria-label={label} checked={mode === value} onCheckedChange={(checked) => { if (checked && mode !== value) { setSearch(""); selectMode(value, input); } }} /><Label htmlFor={`mat-mode-${value}`} className="cursor-pointer text-sm">{label}</Label></div>)}</div><Button variant="outline" size="sm" onClick={() => void refresh()} disabled={loading || (mode === "specific" && !gateId)}><RefreshCw className={`h-4 w-4 ${loading ? "animate-spin motion-reduce:animate-none" : ""}`} />Refresh</Button></>} />
      {mode === "specific" && <section className="glass-card min-w-0 border-y bg-card">
        <div className="flex items-center gap-2 bg-gradient-primary px-4 py-2 text-primary-foreground"><Filter className="h-4 w-4" /><h2 className="text-sm font-semibold">Document Filters</h2></div>
        <form className="flex flex-wrap items-end gap-3 p-4" onSubmit={(e) => { e.preventDefault(); if (input.trim()) { setSearch(""); void load(input); } }}>
          <div className="w-full min-w-0 sm:w-72"><Label htmlFor="mat-doc-gate">Gate ID</Label><Input id="mat-doc-gate" list="material-doc-gates" value={input} onChange={(e) => setInput(e.target.value)} placeholder="Search or enter Gate ID" className="mt-1" /><datalist id="material-doc-gates">{gates.map((id) => <option key={id} value={id} />)}</datalist></div>
          <Button variant="info" type="submit" disabled={loading || !input.trim()}><Search className="h-4 w-4" />View</Button>
          {gateId && <span className="pb-2 text-xs text-muted-foreground">Gate {gateId}</span>}
        </form>
      </section>}
      <section className="glass-card min-w-0 max-w-full border-y bg-card">
        <div className="portal-header-strip flex flex-wrap items-center justify-between gap-3 border-b px-4 py-3">
          <div><h2 className="text-sm font-semibold">Material Documents <span className="text-muted-foreground">({filtered.length}{search ? ` / ${rows.length}` : ""})</span></h2>{lastFetched && <p className="mt-1 text-xs text-muted-foreground">Updated {lastFetched.toLocaleTimeString()}</p>}</div>
          <div className="relative w-full min-w-0 sm:w-72"><Search className="absolute left-3 top-3 h-4 w-4 text-muted-foreground" /><Input aria-label="Search material documents" placeholder="Search material doc or any field" value={search} onChange={(e) => setSearch(e.target.value)} className="pl-9 pr-10" />{search && <Button size="icon" variant="ghost" aria-label="Clear search" title="Clear search" className="absolute right-1 top-1 h-8 w-8" onClick={() => setSearch("")}><X className="h-4 w-4" /></Button>}</div>
        </div>
        {loading ? <div className="flex items-center justify-center gap-2 p-10 text-sm text-muted-foreground" role="status"><Loader2 className="h-5 w-5 animate-spin motion-reduce:animate-none" />Loading material documents…</div> : error ? <div className="flex flex-col items-start gap-3 p-5" role="alert"><p className="flex max-w-full items-start gap-2 break-words text-sm text-destructive"><AlertCircle className="h-4 w-4 shrink-0" />{error}</p><Button size="sm" variant="outline" onClick={() => void refresh()}><RefreshCw className="h-4 w-4" />Retry</Button></div> : filtered.length === 0 ? <div className="p-10 text-center text-sm text-muted-foreground">{mode === "specific" && !gateId ? "No Gate ID selected." : search ? "No material documents match your search." : gateId ? `No material documents found for Gate ${gateId}.` : "No material documents found."}</div> : (
          <div className="max-w-full overflow-x-auto scrollbar-thin"><table className="w-full text-sm"><thead><tr className="border-b bg-muted/40 text-left text-xs text-muted-foreground">{columns.map((c) => <th key={c.path} className="whitespace-nowrap px-4 py-3 font-medium">{c.header}</th>)}</tr></thead><tbody>{filtered.map((row) => <tr key={materialDocumentKey(row)} className="border-b transition-colors last:border-0 hover:bg-muted/30">{columns.map((c) => <td key={c.path} className={`whitespace-nowrap px-4 py-3 ${["MaterialDoc", "GateId"].includes(c.path) ? "font-mono text-xs font-semibold text-primary" : ""}`}>{String(getPath(row, c.path) ?? "") || "—"}</td>)}</tr>)}</tbody></table></div>
        )}
      </section>
    </div>
  );
}