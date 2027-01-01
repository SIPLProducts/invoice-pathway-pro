import { isEntryTypeField } from "@/lib/dmrEntryForm";
import { MultiSelectFilter } from "@/components/MultiSelectFilter";
import { matchesDmrSelections } from "@/lib/multiSelectFilter";
import { scopeHasPlant, useUserScope } from '@/lib/userScope';
import { MessageInfo } from "@/components/MessageInfo";
import { useDmrPlants } from "@/hooks/useDmrPlants";
import { DmrAttachmentsDialog } from "@/components/DmrAttachmentsDialog";
import { Button } from "@/components/ui/button";
import { dmrCreateApi } from "@/lib/dmrHeader";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { ReceiptHistoryPanel } from "@/components/ReceiptHistoryPanel";
import { ReceiptApprovalPanel } from "@/components/ReceiptApprovalPanel";
import { loadReceiptTypes } from "@/lib/receiptHistory";
import { receiptEditable, receiptMatches, receiptTypeLabel } from "@/lib/receiptWorklist";
import { canPrintDmr, postedDmrReceipt, receiptReportMatches, type ReceiptReport } from "@/lib/receiptReports";
import { GrnReceiptPreview } from "@/components/GrnReceiptPreview";
import { DmrRowActions } from "@/components/DmrRowActions";
import { useReceiptUpdates } from "@/lib/receiptUpdates";
import type { GrnReceipt } from "@/lib/grnReceipt";
import { useAuth } from "@/lib/auth";
import { useCallback, useEffect, useMemo, useState } from "react";
import { FileActionButton } from "@/components/ui/file-action-button";
import { FileSpreadsheet, FileDown, CheckCircle2, ClipboardCheck, Ban, CircleAlert } from "lucide-react";
import { toast } from "sonner";
import { exportDmrExcel, exportDmrPdf } from "@/lib/dmrExport";
import type { ColumnDef } from "@/lib/sapApiSchemas";
import logoUrl from "@/assets/rithwik-logo.png";
import { Link } from "react-router-dom";
import { PageHeader } from "@/components/PageHeader";
import { dmrRowStatusClass, dmrRowStatusTone } from "@/lib/dmrRowStatus";
import { getPath } from "@/lib/getPath";
import { Badge } from "@/components/ui/badge";
import { SapLiveTable } from "@/components/SapLiveTable";
import { EditHeaderDialog } from "@/components/EditHeaderDialog";
import { buildSchemaFromApi, moveColumnFirst, renameDmrDisplayColumns } from "@/lib/sapApiSchemas";
import { useGateApis } from "@/hooks/useGateApis";
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent,
  AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from "@/components/ui/alert-dialog";

function renderDmrCell(row: Record<string, unknown>, column: ColumnDef) {
  if (column.path.replace(/_/g, "").toLowerCase() !== "gatestatus") return undefined;
  const value = getPath(row, column.path);
  const tone = dmrRowStatusTone(row);
  if (!tone) return <span className="text-muted-foreground">—</span>;
  const Icon = tone === "receipt" ? CheckCircle2 : tone === "service" ? ClipboardCheck : tone === "cancelled" ? Ban : CircleAlert;
  return (
    <Badge variant="outline" className="dmr-status-badge gap-1.5 rounded-md px-2.5 py-1 text-xs font-bold">
      <Icon className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
      {String(value ?? "")}
    </Badge>
  );
}

export default function SapGateEntries({ report }: { report?: ReceiptReport } = {}) {
  const { can } = useAuth();
  const workspace = useUserScope();
  const [printedDmr, setPrintedDmr] = useState<GrnReceipt | null>(null);
  const [printedGrn, setPrintedGrn] = useState<GrnReceipt | null>(null);
  const [types, setTypes] = useState<Record<string,string>>({});
  const [typeFilter, setTypeFilter] = useState<string[]>([]);
  const [plantFilter, setPlantFilter] = useState<string[]>([]);
  const plantSource = useDmrPlants(!report);
  const [attachmentGate, setAttachmentGate] = useState<string | null>(null);
  const [statusFilter, setStatusFilter] = useState<string[]>([]);
  const [history, setHistory] = useState<Record<string,unknown> | null>(null);
  const [approvalGate, setApprovalGate] = useState<string | null>(null);
  const [editing, setEditing] = useState<{ row: Record<string, unknown> } | null>(null);
  const [refreshKey, setRefreshKey] = useState(0);
  useReceiptUpdates(() => setRefreshKey(key => key + 1));
  const [data, setData] = useState<{
    rows: Record<string, unknown>[];
    selected: Record<string, unknown>[];
    columns: ColumnDef[];
    childColumns?: ColumnDef[];
  }>({ rows: [], selected: [], columns: [] });
  const onDataChange = useCallback((d: typeof data) => setData(d), []);
  const { apis, selectedApi, updateApi, updateNeedsConfig, itemUpdateApi, itemUpdateNeedsConfig } = useGateApis();

  useEffect(() => {
    let cancelled = false;
    loadReceiptTypes().then(values => { if (!cancelled) setTypes(values); }).catch(() => toast.error("Receipt types could not be loaded; SAP records remain available."));
    return () => { cancelled = true; };
  }, [refreshKey]);
  const rowKey = selectedApi?.rowKey ?? "gate_id";
  const mapRow = useCallback((row: Record<string,unknown>) => ({ ...row, receipt_type: receiptTypeLabel(types[String(getPath(row, rowKey) ?? "")]) }), [types, rowKey]);
  const rowFilter = useCallback((row: Record<string,unknown>) => (report ? receiptMatches(row, typeFilter[0] ?? "All", statusFilter[0] ?? "All") && receiptReportMatches(row, report) : matchesDmrSelections(row, typeFilter, statusFilter, plantFilter, plantSource.data?.path || "plant")), [typeFilter, statusFilter, report, plantSource.data?.path, plantFilter]);
  // Build the table schema once per selected API. Rebuilding it on every render
  // gave SapLiveTable new column arrays each time and caused an endless render loop.
  const dmrColumnVisible = useCallback((column: ColumnDef) => !isEntryTypeField(column.path), []);
  const selectedSchema = useMemo(
    () => {
      if (!selectedApi) return null;
      const schema = buildSchemaFromApi(selectedApi);
      const columns = renameDmrDisplayColumns(moveColumnFirst(schema.columns.filter(dmrColumnVisible), "gate_status"));
      return { ...schema, columns: [{ header: "Type", path: "receipt_type" }, ...columns] };
    },
    [selectedApi, dmrColumnVisible],
  );
  const childKey = selectedSchema?.childKey;
  const selectedRow = data.selected.length === 1 ? data.selected[0] : undefined;
  const selectedGateId = selectedRow ? String(getPath(selectedRow, rowKey) ?? "") : "";
  const body = 
        (() => {
          if (!selectedApi) {
            return (
              <div className="rounded-xl border bg-card p-8 text-center text-sm text-muted-foreground">
                No live SAP API configured yet. Open{" "}
                <Link to="/sap/settings" className="font-semibold text-primary hover:underline">
                  SAP Settings
                </Link>{" "}
                and add an Active GET API named{" "}
                <code className="font-mono text-xs">GET DMR LIST</code> (or{" "}
                <code className="font-mono text-xs">Get DMR List</code>) pointing at the gate header endpoint.
              </div>
            );
          }
          return (
            <div className="space-y-3">
              <SapLiveTable
                key={refreshKey}
                api={selectedApi}
                configuredRead
                freezeHeader={!report}
                schema={selectedSchema ?? buildSchemaFromApi(selectedApi)}
                columnFilter={dmrColumnVisible}
                onEdit={!report && updateApi && can("dmr_all", "edit") ? (row) => { const { receipt_type: _type, ...sapRow } = row; setEditing({ row: sapRow }); } : undefined}
                itemUpdateApi={!report && can("dmr_all", "edit") ? itemUpdateApi ?? undefined : undefined}
                onItemSaved={() => setRefreshKey((k) => k + 1)}
                onDataChange={onDataChange}
                selectable
                mapRow={mapRow}
                rowFilter={rowFilter}
                editAllowed={receiptEditable}
                renderActions={report ? row => <div className="flex flex-wrap items-center gap-2">
                  <Button variant="outline" size="sm" onClick={() => setHistory(row)}>History</Button>
                  {canPrintDmr(row) && <Button variant="export" size="sm" onClick={() => setPrintedDmr(postedDmrReceipt(row, String(getPath(row,rowKey) ?? ''), childKey))}>Print DMR</Button>}
                </div> : undefined}
                rowClassName={dmrRowStatusClass}
                renderCell={renderDmrCell}
              />
              {!report && updateNeedsConfig && (
                <div className="rounded-md border border-warning/40 bg-warning/10 px-3 py-2.5 text-xs text-foreground">
                  <div className="font-semibold">
                    Update API found ("{updateNeedsConfig.name}") but the{" "}
                    <span className="font-mono">Update Endpoint</span> template is empty.
                  </div>
                  <div className="mt-1 text-muted-foreground">
                    Open API Settings → {updateNeedsConfig.name} → API Details and set{" "}
                    <span className="font-mono">Update Endpoint</span> to{" "}
                    <code className="font-mono">/api/gate/headers/{"{gate_id}"}</code> to enable per-row editing.
                  </div>
                  <div className="mt-2">
                    <Link
                      to={`/sap/settings/edit/${encodeURIComponent(updateNeedsConfig.name)}`}
                      className="inline-flex items-center rounded border border-warning/50 bg-background px-2 py-1 font-semibold text-warning hover:bg-warning/20"
                    >
                      Configure now
                    </Link>
                  </div>
                </div>
              )}
              {!report && itemUpdateNeedsConfig && (
                <div className="rounded-md border border-warning/40 bg-warning/10 px-3 py-2.5 text-xs text-foreground">
                  <div className="font-semibold">
                    Item-update API found ("{itemUpdateNeedsConfig.name}") but the{" "}
                    <span className="font-mono">Update Endpoint</span> template is empty.
                  </div>
                  <div className="mt-1 text-muted-foreground">
                    Open API Settings → {itemUpdateNeedsConfig.name} → API Details and set{" "}
                    <span className="font-mono">Update Endpoint</span> to{" "}
                    <code className="font-mono">/api/gate/items/{"{gate_id}"}/{"{item_no}"}</code>{" "}
                    to enable per-line-item editing inside the Items popup.
                  </div>
                  <div className="mt-2">
                    <Link
                      to={`/sap/settings/edit/${encodeURIComponent(itemUpdateNeedsConfig.name)}`}
                      className="inline-flex items-center rounded border border-warning/50 bg-background px-2 py-1 font-semibold text-warning hover:bg-warning/20"
                    >
                      Configure now
                    </Link>
                  </div>
                </div>
              )}
              {!report && !updateApi && !updateNeedsConfig && (
                <div className="rounded-md border border-dashed bg-muted/30 px-3 py-2 text-xs text-muted-foreground">
                  Tip: configure an Active API with an{" "}
                  <code className="font-mono">Update Endpoint</code> (e.g.{" "}
                  <code className="font-mono">/api/gate/headers/{"{gate_id}"}</code>) on{" "}
                  <Link to="/sap/settings" className="font-semibold text-primary hover:underline">
                    SAP Settings
                  </Link>{" "}
                  to enable per-row editing.
                </div>
              )}
              {editing && updateApi && (
                <EditHeaderDialog
                  api={updateApi}
                  row={editing.row}
                  headerFields={dmrCreateApi(apis)?.requestHeaderFields ?? selectedApi.requestHeaderFields ?? []}
                  onClose={() => setEditing(null)}
                  onSaved={() => setRefreshKey((k) => k + 1)}
                />
              )}
            </div>
          );
        })();
  return (
    <>
      <PageHeader
        title={report ? `${report} report` : "All DMR"}
        description={report ? undefined : "Live gate entries from SAP — view and edit headers and line items."}
        actions={
          <div className="flex flex-col items-start gap-1 sm:items-end">
            <div className="flex flex-wrap items-center gap-2">
              <FileActionButton
                variant="pdf"
                label="Download PDF"
                icon={<FileDown aria-hidden="true" />}
                disabled={report ? data.rows.length === 0 : data.selected.length !== 1}
                title={report ? "Download filtered report as PDF" : data.selected.length === 1 ? "Download the selected DMR as PDF" : "Select one DMR to enable PDF download"}
                onAction={async () => {
                  if (report) { await exportDmrPdf(data.rows, data.columns, childKey, data.childColumns, logoUrl); return; }
                  const row = data.selected[0];
                  if (!row) throw new Error("Select one DMR first.");
                  await exportDmrPdf([row], data.columns, childKey, data.childColumns, logoUrl);
                }}
                onError={(error) => toast.error("Could not create PDF", { description: String(error) })}
              />
              <FileActionButton
                variant="excel"
                label="Download Excel"
                icon={<FileSpreadsheet aria-hidden="true" />}
                disabled={data.rows.length === 0}
                title="Download the listed DMR records as Excel"
                onAction={() => exportDmrExcel(data.rows, data.columns, childKey, data.childColumns)}
                onError={(error) => toast.error("Could not create Excel", { description: String(error) })}
              />
            </div>
            {!report && <p className="text-xs text-muted-foreground" aria-live="polite">
              {data.selected.length === 1 ? "One DMR selected · PDF ready" : "Select one DMR for PDF · Excel downloads the listed records"}
            </p>}
          </div>
        }
      />
      <div className="mb-3 flex flex-wrap items-center gap-3">
        {!report && <><MultiSelectFilter label="Plant filter" allLabel="All plants" value={plantFilter} onChange={setPlantFilter} options={(plantSource.data?.codes ?? []).filter(code => !workspace || scopeHasPlant(workspace, code)).map(code => ({ value: code, label: code }))} />
        {plantSource.loading && <span role="status" className="text-xs text-muted-foreground">Loading plants…</span>}
        {plantSource.sourceError && <div className="flex items-center gap-2"><MessageInfo summary="Plant choices unavailable."><p>{plantSource.sourceError}</p></MessageInfo><Button variant="outline" size="sm" onClick={plantSource.refresh}>Retry plants</Button></div>}</>}

        {report ? <>
          <Select value={typeFilter[0] ?? "All"} onValueChange={value => setTypeFilter(value === "All" ? [] : [value])}><SelectTrigger aria-label="Receipt type filter" className="w-40"><SelectValue /></SelectTrigger><SelectContent>{["All","DMR","DSR","DER","Unknown"].map(v => <SelectItem key={v} value={v}>{v === "All" ? "All types" : v}</SelectItem>)}</SelectContent></Select>
          <Select value={statusFilter[0] ?? "All"} onValueChange={value => setStatusFilter(value === "All" ? [] : [value])}><SelectTrigger aria-label="SAP status filter" className="w-44"><SelectValue /></SelectTrigger><SelectContent>{["All","Open","GR Posted","SES Posted","Cancelled"].map(v => <SelectItem key={v} value={v}>{v === "All" ? "All SAP statuses" : v}</SelectItem>)}</SelectContent></Select>
        </> : <>
          <MultiSelectFilter label="Receipt type filter" allLabel="All types" value={typeFilter} onChange={setTypeFilter} options={["DMR", "DSR", "DER", "Unknown"].map(value => ({ value, label: value }))} />
          <MultiSelectFilter label="SAP status filter" allLabel="All SAP statuses" value={statusFilter} onChange={setStatusFilter} options={["Open", "GR Posted", "SES Posted", "Cancelled"].map(value => ({ value, label: value }))} />
          <DmrRowActions key={selectedGateId || "no-selection"} inline disabled={!selectedRow || !selectedGateId}
            row={selectedRow ?? {}} gateId={selectedGateId} displayAvailable={can("dmr_display") && !!selectedGateId}
            childKey={childKey} apis={apis} onHistory={() => { if (selectedRow) setHistory(selectedRow); }}
            onAttachments={() => { if (selectedGateId) setAttachmentGate(selectedGateId); }} onPreview={setPrintedGrn}
            onSubmitApproval={() => { if (selectedGateId) setApprovalGate(selectedGateId); }}
            onPrintDmr={selectedRow && canPrintDmr(selectedRow) ? () => setPrintedDmr(postedDmrReceipt(selectedRow, selectedGateId, childKey)) : undefined} />
          <span className="text-xs text-muted-foreground" aria-live="polite">{selectedGateId ? `Selected DR: ${selectedGateId}` : "Select a row to enable actions"}</span>
        </>}
      </div>
      {body}
      {printedDmr && <GrnReceiptPreview receipt={printedDmr} kind="DMR" onClose={() => setPrintedDmr(null)} />}
      {printedGrn && <GrnReceiptPreview receipt={printedGrn} onClose={() => setPrintedGrn(null)} />}
      {attachmentGate && <DmrAttachmentsDialog gateId={attachmentGate} onClose={() => setAttachmentGate(null)} />}
      {history && <ReceiptHistoryPanel gateId={String(getPath(history, rowKey) ?? "")} status={String(getPath(history, "gate_status") ?? "")} onClose={() => setHistory(null)} />}
      {approvalGate && <ReceiptApprovalPanel mode="submission" gateId={approvalGate} onClose={() => setApprovalGate(null)} onChanged={() => setRefreshKey(key => key + 1)} />}
    </>
  );
}
