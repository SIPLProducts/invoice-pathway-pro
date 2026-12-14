import { useAuth } from "@/lib/auth";
import { receiptEditable } from "@/lib/receiptWorklist";
import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { Loader2, Search, Pencil } from "lucide-react";
import { PageHeader } from "@/components/PageHeader";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { EditableItemsTable } from "@/components/EditableItemsTable";
import { EditHeaderDialog } from "@/components/EditHeaderDialog";
import { useGateApis } from "@/hooks/useGateApis";
import { useSapProxy } from "@/hooks/useSapProxy";
import { buildSchemaFromApi, mergeColumnsWithData } from "@/lib/sapApiSchemas";
import { getPath } from "@/lib/getPath";
import { dmrCreateApi, dmrHeaderModel } from "@/lib/dmrHeader";
import { DmrHeaderFields } from "@/components/DmrHeaderFields";
import { ReceiptTypeCorrection } from "@/components/ReceiptTypeCorrection";

type Row = Record<string, unknown>;
const show = (v: unknown) => (v === null || v === undefined || v === "" ? "—" : String(v));
const norm = (v: unknown) => String(v ?? "").trim().replace(/^0+(?=.)/, "").toLowerCase();

export default function DMRUpdate() {
  const {can} = useAuth();
  const editable = can("dmr_change", "edit");
  const { apis, selectedApi, updateApi, itemUpdateApi } = useGateApis();
  const schema = useMemo(() => (selectedApi ? buildSchemaFromApi(selectedApi) : null), [selectedApi]);
  const proxy = useSapProxy<Row>(selectedApi, schema ?? { proxyPath: "", columns: [] } as never, true);
  const [gateId, setGateId] = useState("");
  const [query, setQuery] = useState("");
  const [editing, setEditing] = useState(false);

  const keyPath = selectedApi?.keyField ?? selectedApi?.rowKey ?? schema?.rowKey ?? "gate_id";
  const found = useMemo(() => {
    if (!query) return null;
    return proxy.rows.find((r) => norm(getPath(r, keyPath)) === norm(query)) ?? null;
  }, [proxy.rows, query, keyPath]);

  const [searched, setSearched] = useState(false);
  useEffect(() => { if (query && !proxy.loading) setSearched(true); }, [proxy.loading, query]);

  const fetchGate = () => {
    const id = gateId.trim();
    if (!id) return;
    setSearched(false);
    setQuery(id);
    proxy.refresh();
  };

  const items = found && schema?.childKey ? ((getPath(found, schema.childKey) as Row[]) ?? []) : [];
  const createHeaderFields = dmrCreateApi(apis)?.requestHeaderFields ?? selectedApi?.requestHeaderFields ?? [];
  const headerModel = useMemo(() => found ? dmrHeaderModel(createHeaderFields, found, [], keyPath, schema?.childKey) : null, [createHeaderFields, found, keyPath, schema?.childKey]);
  // Show every field SAP returns (header + item), not only the configured ones.
  const viewSchema = useMemo(() => {
    if (!schema || !found) return schema;
    const hide = schema.childKey ? [schema.childKey] : [];
    return {
      ...schema,
      columns: mergeColumnsWithData(schema.columns, [found], hide),
      childColumns: schema.childColumns || items.length ? mergeColumnsWithData(schema.childColumns ?? [], items) : undefined,
    };
  }, [schema, found, items]);

  return (
    <>
      <PageHeader title="Change DMR" description="Enter a Gate ID to load the DMR from SAP, then edit and update it." />
      {!selectedApi ? (
        <div className="rounded-xl border bg-card p-8 text-center text-sm text-muted-foreground">
          No Get DMR API configured. Open <Link to="/sap/settings" className="font-semibold text-primary hover:underline">SAP Settings</Link>.
        </div>
      ) : (
        <div className="space-y-4">
          <Card>
            <CardContent className="flex flex-wrap items-end gap-3 pt-6">
              <div className="w-64">
                <label className="text-sm font-medium" htmlFor="gate-id">Gate ID</label>
                <Input id="gate-id" value={gateId} onChange={(e) => setGateId(e.target.value)}
                  onKeyDown={(e) => e.key === "Enter" && fetchGate()} placeholder="e.g. 1000000001" />
              </div>
              <Button onClick={fetchGate} disabled={!gateId.trim() || proxy.loading}>
                {proxy.loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Search className="h-4 w-4" />} Fetch
              </Button>
            </CardContent>
          </Card>

          {proxy.error && <div className="rounded-md border border-destructive/40 bg-destructive/10 px-3 py-2 text-sm">{proxy.error.message}</div>}
          {query && searched && !proxy.loading && !proxy.error && !found && (
            <div className="rounded-md border border-warning/40 bg-warning/10 px-3 py-2 text-sm">Gate ID "{query}" not found in SAP.</div>
          )}

          {found && schema && (
            <>
              <Card>
                <CardHeader className="flex flex-row items-center justify-between space-y-0">
                  <CardTitle className="text-base">Receipt {show(getPath(found, keyPath))}</CardTitle>
                  {receiptEditable(found) ? <Button onClick={() => { if (editable) setEditing(true); }} disabled={!updateApi || !editable}>
                    <Pencil className="h-4 w-4" /> Edit & Update in SAP
                  </Button> : <span className="text-xs text-muted-foreground">Locked — posted in SAP</span>}
                </CardHeader>
                <CardContent>
                  <ReceiptTypeCorrection key={String(getPath(found, keyPath))} gateId={String(getPath(found, keyPath) ?? '')} editable={editable && receiptEditable(found)} />
                  {headerModel && <DmrHeaderFields model={headerModel} />}
                  {!updateApi && <div className="col-span-full text-xs text-muted-foreground">No Update Header API configured in SAP Settings.</div>}
                </CardContent>
              </Card>
              {viewSchema?.childColumns && items.length > 0 && (
                <Card>
                  <CardHeader><CardTitle className="text-base">Line items</CardTitle></CardHeader>
                  <CardContent>
                    <EditableItemsTable schema={viewSchema ?? schema} parentRow={found} items={items} itemUpdateApi={editable ? itemUpdateApi ?? undefined : undefined} onSaved={() => proxy.refresh()} />
                    {!itemUpdateApi && <div className="mt-2 text-xs text-muted-foreground">No "Update Multiple DMR Line Items" API configured — set one in <Link to="/sap/settings" className="font-semibold text-primary hover:underline">SAP Settings</Link> to edit line items.</div>}
                  </CardContent>
                </Card>
              )}
            </>
          )}
          {editable && editing && found && updateApi && (
            <EditHeaderDialog api={updateApi} row={found} headerFields={createHeaderFields} onClose={() => setEditing(false)} onSaved={() => proxy.refresh()} />
          )}
        </div>
      )}
    </>
  );
}
