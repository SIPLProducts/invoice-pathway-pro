import { Fragment, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Link } from "react-router-dom";
import { Button } from "@/components/ui/button";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";
import { useSapProxy } from "@/hooks/useSapProxy";
import { mergeColumnsWithData, sortNewestFirst, type ColumnDef, type SapApiSchema } from "@/lib/sapApiSchemas";
import type { SapApi } from "@/lib/sapApisStore";
import { getPath } from "@/lib/getPath";
import { formatDateDisplay } from "@/lib/formatDate";
import { Input } from "@/components/ui/input";
import { filterRowsByQuery } from "@/lib/rowSearch";
import { RefreshCw, Search, X, AlertCircle, Wifi, WifiOff, Package, KeyRound, Pencil } from "lucide-react";
import { cn } from "@/lib/utils";
import { EditableItemsTable } from "@/components/EditableItemsTable";

interface Props {
  api: SapApi;
  /** Opt in to complete service-scoped reads without changing other worklists. */
  configuredRead?: boolean;
  /** Bounded body scrolling and frozen headings, opt-in per worklist. */
  freezeHeader?: boolean;
  schema: SapApiSchema;
  onEdit?: (row: Record<string, unknown>) => void;
  itemUpdateApi?: SapApi;
  onItemSaved?: () => void;
  selectable?: boolean;
  /** Optional presentation applied only to header data rows. */
  rowClassName?: (row: Record<string, unknown>) => string;
  /** Optional header-cell presentation; undefined retains standard formatting. */
  renderCell?: (row: Record<string, unknown>, column: ColumnDef) => ReactNode;
  /** Optional header-only column filter, including inferred SAP properties. */
  columnFilter?: (column: ColumnDef) => boolean;
  rowFilter?: (row: Record<string, unknown>) => boolean;
  mapRow?: (row: Record<string, unknown>) => Record<string, unknown>;
  editAllowed?: (row: Record<string, unknown>) => boolean;
  renderActions?: (row: Record<string, unknown>) => ReactNode;
  /** Optional action placement; omitted keeps the existing trailing History column. */
  actionsAfterColumn?: string;
  onRowClick?: (row: Record<string, unknown>) => void;
  /** Reports loaded rows, the displayed columns and the selected rows. */
  onDataChange?: (data: {
    rows: Record<string, unknown>[];
    selected: Record<string, unknown>[];
    columns: ColumnDef[];
    childColumns?: ColumnDef[];
  }) => void;
}

function formatCell(value: unknown, col: ColumnDef): string {
  if (value === null || value === undefined || value === "") return "—";
  switch (col.format) {
    case "number":
      return typeof value === "number" ? value.toLocaleString() : String(value);
    case "date":
      return formatDateDisplay(value);
    case "time":
      return String(value);
    default:
      return String(value);
  }
}

export function SapLiveTable({ api, schema, configuredRead, freezeHeader, onEdit, itemUpdateApi, onItemSaved, selectable, onDataChange, onRowClick, rowClassName, renderCell, rowFilter, mapRow, editAllowed, renderActions, actionsAfterColumn, columnFilter }: Props) {
  const { rows: rawRows, loading, error, lastFetched, proxyConfigured, refresh } = useSapProxy(api, schema, configuredRead);
  // Add a derived Total Quantity (sum of line-item Quantity) to each header row.
  const rows = useMemo(() => {
    const sorted = sortNewestFirst((rawRows as Record<string, unknown>[]).map(r => mapRow ? mapRow(r) : r));
    if (!schema.childKey) return sorted;
    return sorted.map((r) => {
      const items = (getPath(r, schema.childKey ?? "") as Record<string, unknown>[]) ?? [];
      if (!Array.isArray(items) || !items.length) return r;
      let sum = 0;
      for (const it of items) {
        const k = Object.keys(it).find((x) => x.toLowerCase() === "quantity");
        const n = Number(k ? it[k] : NaN);
        if (!Number.isNaN(n)) sum += n;
      }
      return { ...r, TotalQuantity: sum };
    });
  }, [rawRows, schema.childKey, mapRow]);

  const [openRow, setOpenRow] = useState<{
    key: string;
    items: Record<string, unknown>[];
    parent: Record<string, unknown>;
  } | null>(null);

  const hiddenHeader = (api.responseHeaderFields ?? []).filter((f) => f.showInTable === false).map((f) => f.key);
  const hiddenItem = (api.responseItemFields ?? []).filter((f) => f.showInTable === false).map((f) => f.key);
  const columns = useMemo(
    () => {
      const cols = mergeColumnsWithData(schema.columns, rows as Record<string, unknown>[], hiddenHeader).filter((column) => !columnFilter || columnFilter(column));
      if (!schema.childKey || cols.some((c) => c.path === "TotalQuantity")) return cols;
      return [...cols, { header: "Total Quantity", path: "TotalQuantity", align: "right" as const }];
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [schema.columns, rows, columnFilter],
  );
  const childColumns = useMemo(() => {
    if (!schema.childKey) return schema.childColumns;
    const all = (rows as Record<string, unknown>[]).flatMap(
      (r) => ((getPath(r, schema.childKey ?? "") as Record<string, unknown>[]) ?? []),
    );
    const merged = mergeColumnsWithData(schema.childColumns ?? [], all, hiddenItem);
    return merged.length ? merged : undefined;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [schema.childKey, schema.childColumns, rows]);
  const viewSchema = useMemo(() => ({ ...schema, columns, childColumns }), [schema, columns, childColumns]);
  const hasChildren = Boolean(schema.childKey && childColumns?.length);

  const [query, setQuery] = useState("");
  const allRows = useMemo(
    () => filterRowsByQuery(rowFilter ? rows.filter(rowFilter) : rows, query, schema.childKey),
    [rows, query, schema.childKey, rowFilter],
  );
  const keyOf = (row: Record<string, unknown>, idx: number) => String(getPath(row, schema.rowKey) ?? idx);
  const [pageSize, setPageSize] = useState(25);
  const [page, setPage] = useState(1);
  const [selectedKey, setSelectedKey] = useState<string | null>(null);
  useEffect(() => {
    if (freezeHeader && selectedKey && !allRows.some((row, index) => keyOf(row, index) === selectedKey)) setSelectedKey(null);
  }, [freezeHeader, allRows, selectedKey]);
  const total = allRows.length;
  const pageCount = Math.max(1, Math.ceil(total / pageSize));
  const safePage = Math.min(page, pageCount);
  const start = (safePage - 1) * pageSize;
  const pageRows = allRows.slice(start, start + pageSize);

  // Only notify the parent when the data really changed (guards against render loops).
  const lastReported = useRef<{ rows: unknown; selectedKey: string | null; columns: unknown; childColumns: unknown } | null>(null);
  useEffect(() => {
    if (!onDataChange) return;
    const prev = lastReported.current;
    if (
      prev &&
      prev.rows === allRows &&
      prev.selectedKey === selectedKey &&
      JSON.stringify(prev.columns) === JSON.stringify(columns) &&
      JSON.stringify(prev.childColumns) === JSON.stringify(childColumns)
    ) return;
    lastReported.current = { rows: allRows, selectedKey, columns, childColumns };
    onDataChange({
      rows: allRows,
      selected: selectedKey
        ? allRows.filter((r, i) => keyOf(r, i) === selectedKey)
        : [],
      columns,
      childColumns,
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [allRows, selectedKey, columns, childColumns]);
  const inlineActions = !!renderActions && !!actionsAfterColumn && columns.some(c => c.path === actionsAfterColumn);
  const extraCols = (selectable ? 1 : 0) + (hasChildren ? 1 : 0) + (onEdit ? 1 : 0) + (renderActions ? 1 : 0);

  return (
    <div className="glass-card rounded-xl border bg-card shadow-card">
      {/* Toolbar */}
      <div className="portal-header-strip flex flex-wrap items-center justify-between gap-2 border-b px-4 py-3">
        <div className="flex flex-wrap items-center gap-2">
          <h3 className="text-sm font-semibold">{schema.label}</h3>
          <span className="rounded-full bg-muted px-2 py-0.5 text-[10px] font-semibold text-muted-foreground">
            {query.trim() ? `${total} of ${rows.length}` : total} record{total === 1 ? "" : "s"}
            {selectedKey && ` · 1 selected`}
          </span>
          <div className="relative w-56">
            <Search className="pointer-events-none absolute left-2 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground" />
            <Input
              value={query}
              onChange={(e) => { setQuery(e.target.value); setPage(1); }}
              placeholder="Search Gate ID, PO, vendor, vehicle…"
              className="h-8 pl-7 pr-7 text-xs"
              aria-label="Search DMR"
            />
            {query && (
              <button type="button" onClick={() => setQuery("")} className="absolute right-2 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground" aria-label="Clear search">
                <X className="h-3.5 w-3.5" />
              </button>
            )}
          </div>
          {proxyConfigured ? (
            <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/10 px-2 py-0.5 text-[10px] font-semibold text-emerald-600">
              <Wifi className="h-3 w-3" /> Live
            </span>
          ) : (
            <span className="inline-flex items-center gap-1 rounded-full bg-amber-500/10 px-2 py-0.5 text-[10px] font-semibold text-amber-600">
              <WifiOff className="h-3 w-3" /> Proxy not configured
            </span>
          )}
          {error && (
            <span className="inline-flex items-center gap-1 rounded-full bg-destructive/10 px-2 py-0.5 text-[10px] font-semibold text-destructive">
              <AlertCircle className="h-3 w-3" /> Error
            </span>
          )}
        </div>
        <div className="flex items-center gap-3 text-xs text-muted-foreground">
          {lastFetched && <span>Updated {lastFetched.toLocaleTimeString()}</span>}
          <Button
            variant="outline"
            size="sm"
            onClick={() => { if (freezeHeader) setSelectedKey(null); refresh(); }}
            disabled={!proxyConfigured || loading}
          >
            <RefreshCw className={cn("h-4 w-4", loading && "animate-spin")} />
            Refresh
          </Button>
        </div>
      </div>

      {!proxyConfigured && (
        <div className="space-y-3 px-4 py-8 text-center text-sm text-muted-foreground">
          <div>
            Records can't load yet — the <strong>Node.js Middleware URL</strong> isn't set
            for <code className="rounded bg-muted px-1.5 py-0.5 font-mono text-xs">{api.name}</code>.
          </div>
          <div className="text-xs">
            Each browser stores its own SAP API settings, so every user opening this shared
            project must set the middleware URL once.
          </div>
          <div className="flex flex-wrap items-center justify-center gap-2">
            <Link
              to={`/sap/settings/edit/${encodeURIComponent(api.name)}`}
              className="inline-flex items-center gap-1.5 rounded-md border border-primary/40 bg-primary/10 px-3 py-1.5 text-xs font-semibold text-primary hover:bg-primary/20"
            >
              Configure middleware URL
            </Link>
            <Link
              to="/sap/settings"
              className="inline-flex items-center gap-1.5 rounded-md border px-3 py-1.5 text-xs font-semibold hover:bg-muted"
            >
              Open SAP Settings
            </Link>
          </div>
        </div>
      )}

      {proxyConfigured && error && (
        <div
          className={cn(
            "border-b px-4 py-3 text-sm",
            error.code === "sap_session_expired" ||
              error.code === "sap_auth_redirect" ||
              error.code === "sap_no_cookies"
              ? "bg-warning/10 text-warning-foreground"
              : "bg-destructive/5 text-destructive",
          )}
        >
          <div className="flex items-center gap-2 font-semibold">
            {error.code === "sap_session_expired" ||
            error.code === "sap_auth_redirect" ||
            error.code === "sap_no_cookies" ? (
              <KeyRound className="h-4 w-4 text-warning" />
            ) : (
              <AlertCircle className="h-4 w-4" />
            )}
            {error.code === "sap_session_expired"
              ? "SAP browser session expired"
              : error.code === "sap_auth_redirect"
                ? "SAP authentication required"
                : error.code === "sap_no_cookies"
                  ? "SAP did not issue session cookies"
                  : "Failed to load from SAP"}
            {error.code && (
              <code className="rounded bg-foreground/10 px-1.5 py-0.5 font-mono text-[10px]">
                {error.code}
              </code>
            )}
          </div>
          <div className="mt-1 whitespace-pre-wrap text-xs">{error.message}</div>
          {error.hint && error.code !== "sap_no_cookies" && (
            <div className="mt-2 rounded border border-border bg-background/60 px-3 py-2 text-xs text-foreground">
              <span className="font-semibold">How to fix: </span>
              {error.hint}
            </div>
          )}
          {error.code === "sap_no_cookies" && (
            <div className="mt-2 rounded border border-border bg-background/60 px-3 py-2 text-xs text-foreground">
              This SAP tenant does not issue browser session cookies. The middleware should
              auto-fallback to stateless Basic auth on the next call. If this error persists,
              ensure <code className="rounded bg-muted px-1 font-mono">SAP_USER</code> /{" "}
              <code className="rounded bg-muted px-1 font-mono">SAP_PASSWORD</code> are set in{" "}
              <code className="rounded bg-muted px-1 font-mono">middleware/.env</code>, or switch
              to <code className="rounded bg-muted px-1 font-mono">SAP_AUTH_MODE=oauth_cc</code>.
            </div>
          )}
          {(error.code === "sap_session_expired" || error.code === "sap_auth_redirect") && (
            <div className="mt-2">
              <Link
                to="/sap/settings"
                className="inline-flex items-center gap-1.5 rounded-md border border-warning/40 bg-warning/15 px-2.5 py-1 text-xs font-semibold text-warning hover:bg-warning/25"
              >
                <KeyRound className="h-3 w-3" />
                Open SAP Settings → SAP Browser Session
              </Link>
            </div>
          )}
        </div>
      )}

      {proxyConfigured && (
        <div className={freezeHeader ? "min-w-0" : "overflow-x-auto scrollbar-thin"}>
          <Table containerClassName={freezeHeader ? "max-h-[min(60dvh,42rem)] scrollbar-thin overscroll-contain" : undefined}>
            <TableHeader className={freezeHeader ? "sticky top-0 z-10 bg-muted [&_th]:bg-muted" : undefined}>
              <TableRow className="bg-muted/40">
                {selectable && (
                  <TableHead className="w-10" aria-label="Select row" />
                )}
                {columns.map((c) => (
                  <Fragment key={c.path}><TableHead
                    key={c.path}
                    className={cn(
                      "whitespace-nowrap text-xs uppercase tracking-wider",
                      c.align === "right" && "text-right",
                    )}
                  >
                    {c.header}
                  </TableHead>{inlineActions && c.path === actionsAfterColumn && <TableHead>History</TableHead>}</Fragment>
                ))}
                {hasChildren && (
                  <TableHead className="whitespace-nowrap text-xs uppercase tracking-wider">
                    Items
                  </TableHead>
                )}
                {renderActions && !inlineActions && <TableHead>History</TableHead>}
                {onEdit && (
                  <TableHead className="whitespace-nowrap text-xs uppercase tracking-wider">
                    Edit
                  </TableHead>
                )}
              </TableRow>
            </TableHeader>
            <TableBody>
              {loading && rows.length === 0 && (
                <TableRow>
                  <TableCell
                    colSpan={columns.length + extraCols}
                    className="py-8 text-center text-sm text-muted-foreground"
                  >
                    Loading…
                  </TableCell>
                </TableRow>
              )}
              {!loading && rows.length === 0 && !error && (
                <TableRow>
                  <TableCell
                    colSpan={columns.length + extraCols}
                    className="py-8 text-center text-sm text-muted-foreground"
                  >
                    No records returned by SAP.
                  </TableCell>
                </TableRow>
              )}
              {!loading && rows.length > 0 && total === 0 && <TableRow><TableCell colSpan={columns.length + extraCols} className="py-8 text-center text-sm text-muted-foreground">No matching records.</TableCell></TableRow>}
              {pageRows.map((row, i) => {
                const idx = start + i;
                const key = keyOf(row, idx);
                const children = hasChildren
                  ? ((getPath(row, schema.childKey ?? "") as Record<string, unknown>[]) ?? [])
                  : [];
                const keyFieldName = api.keyField ?? api.rowKey ?? schema.rowKey;
                const editKey = keyFieldName ? row[keyFieldName] : undefined;
                const canEdit = editKey !== undefined && editKey !== null && editKey !== "";
                return (
                  <TableRow key={key} className={cn("hover:bg-muted/30", (selectable || onRowClick) && "cursor-pointer", rowClassName?.(row))} onClick={() => { setSelectedKey(key); onRowClick?.(row); }} title={selectable ? "Click to select" : undefined} data-state={selectedKey === key ? "selected" : undefined}>
                    {selectable && (
                      <TableCell className="w-10">
                        <input
                          type="radio"
                          name="sap-row-select"
                          className="h-4 w-4 cursor-pointer accent-primary"
                          checked={selectedKey === key}
                          onChange={() => setSelectedKey(key)}
                          onClick={(e) => e.stopPropagation()}
                          aria-label={`Select ${key}`}
                        />
                      </TableCell>
                    )}
                    {columns.map((c) => (
                      <Fragment key={c.path}><TableCell
                        key={c.path}
                        className={cn(
                          "whitespace-nowrap text-sm",
                          c.align === "right" && "text-right font-mono",
                        )}
                      >
                        {renderCell?.(row, c) ?? formatCell(getPath(row, c.path), c)}
                      </TableCell>{inlineActions && c.path === actionsAfterColumn && <TableCell onClick={e => e.stopPropagation()}>{renderActions?.(row)}</TableCell>}</Fragment>
                    ))}
                    {hasChildren && (
                      <TableCell className="whitespace-nowrap">
                        <Button
                          variant="outline"
                          size="sm"
                          className="h-7 gap-1.5 text-xs"
                          disabled={children.length === 0}
                          onClick={(e) => { e.stopPropagation(); setOpenRow({ key, items: children, parent: row }); }}
                        >
                          <Package className="h-3 w-3" />
                          {children.length} item{children.length === 1 ? "" : "s"}
                        </Button>
                      </TableCell>
                    )}
                    {renderActions && !inlineActions && <TableCell onClick={e => e.stopPropagation()}>{renderActions(row)}</TableCell>}
                    {onEdit && (
                      <TableCell className="whitespace-nowrap">
                        {editAllowed && !editAllowed(row) ? <span className="text-xs text-muted-foreground">Locked — posted in SAP</span> : <Button
                          variant="outline"
                          size="sm"
                          className="h-7 gap-1.5 text-xs"
                          disabled={!canEdit}
                          onClick={(e) => { e.stopPropagation(); onEdit(row); }}
                          title={canEdit ? "Edit header" : `Missing ${String(keyFieldName)}`}
                        >
                          <Pencil className="h-3 w-3" />
                          Edit
                        </Button>}
                      </TableCell>
                    )}
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        </div>
      )}

      {proxyConfigured && total > 0 && (
        <div className="flex flex-wrap items-center justify-between gap-3 border-t px-4 py-3 text-xs text-muted-foreground">
          <div>
            Showing {start + 1}–{Math.min(start + pageSize, total)} of {total} entries
          </div>
          <div className="flex items-center gap-2">
            <span>Rows per page</span>
            <Select value={String(pageSize)} onValueChange={(v) => { setPageSize(Number(v)); setPage(1); }}>
              <SelectTrigger className="h-8 w-20"><SelectValue /></SelectTrigger>
              <SelectContent>
                {[10, 25, 50, 100].map((n) => (
                  <SelectItem key={n} value={String(n)}>{n}</SelectItem>
                ))}
              </SelectContent>
            </Select>
            <Button variant="outline" size="sm" disabled={safePage <= 1} onClick={() => setPage(safePage - 1)}>
              Previous
            </Button>
            <span className="px-1 font-medium text-foreground">
              Page {safePage} of {pageCount}
            </span>
            <Button variant="outline" size="sm" disabled={safePage >= pageCount} onClick={() => setPage(safePage + 1)}>
              Next
            </Button>
          </div>
        </div>
      )}

      {/* Items popup */}
      <Dialog open={!!openRow} onOpenChange={(o) => !o && setOpenRow(null)}>
        <DialogContent className="flex max-h-[calc(100dvh-2rem)] w-[calc(100%-2rem)] max-w-5xl min-w-0 flex-col overflow-hidden">
          <DialogHeader>
            <DialogTitle>Line items — {openRow?.key}</DialogTitle>
            <DialogDescription>
              {openRow?.items.length ?? 0} item(s) for this gate entry.
            </DialogDescription>
          </DialogHeader>
          {childColumns && openRow && (
            <EditableItemsTable
              schema={viewSchema}
              parentRow={openRow.parent}
              items={openRow.items}
              itemUpdateApi={editAllowed && !editAllowed(openRow.parent) ? undefined : itemUpdateApi}
              onSaved={(updated, idx) => {
                setOpenRow((prev) => {
                  if (!prev) return prev;
                  const nextItems = prev.items.slice();
                  nextItems[idx] = { ...nextItems[idx], ...updated };
                  return { ...prev, items: nextItems };
                });
                onItemSaved?.();
              }}
            />
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}

export default SapLiveTable;
