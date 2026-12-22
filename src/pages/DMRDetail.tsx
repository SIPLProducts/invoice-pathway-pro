import { useMemo } from "react";
import { Link, useParams } from "react-router-dom";
import { ArrowLeft, Loader2, RefreshCw } from "lucide-react";
import { PageHeader } from "@/components/PageHeader";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { DmrHeaderFields } from "@/components/DmrHeaderFields";
import { EditableItemsTable } from "@/components/EditableItemsTable";
import { useGateApis } from "@/hooks/useGateApis";
import { useSapProxy } from "@/hooks/useSapProxy";
import { buildSchemaFromApi, mergeColumnsWithData } from "@/lib/sapApiSchemas";
import { dmrCreateApi, dmrHeaderModel } from "@/lib/dmrHeader";
import { getPath } from "@/lib/getPath";
import { InvoiceAttachmentsAction } from "@/components/InvoiceAttachmentsAction";

type Row = Record<string, unknown>;
const norm = (value: unknown) => String(value ?? "").trim().replace(/^0+(?=.)/, "").toLowerCase();

export default function DMRDetail() {
  const { id } = useParams();
  const { apis, selectedApi } = useGateApis();
  const schema = useMemo(() => selectedApi ? buildSchemaFromApi(selectedApi) : null, [selectedApi]);
  const proxy = useSapProxy<Row>(selectedApi, schema ?? { proxyPath: "", columns: [] } as never, true);
  const keyPath = selectedApi?.keyField ?? selectedApi?.rowKey ?? schema?.rowKey ?? "gate_id";
  const row = id ? proxy.rows.find((candidate) => norm(getPath(candidate, keyPath)) === norm(id)) : undefined;
  const fields = dmrCreateApi(apis)?.requestHeaderFields ?? selectedApi?.requestHeaderFields ?? [];
  const model = useMemo(() => row ? dmrHeaderModel(fields, row, [], keyPath, schema?.childKey) : null, [fields, row, keyPath, schema?.childKey]);
  const returnedItems = row && schema?.childKey ? getPath(row, schema.childKey) : undefined;
  const items: Row[] = Array.isArray(returnedItems) ? returnedItems : [];
  const itemSchema = schema ? { ...schema, childColumns: mergeColumnsWithData(schema.childColumns ?? [], items) } : undefined;

  return <>
    <Link to="/dmr/sap-gate-entries" className="mb-3 inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground">
      <ArrowLeft className="h-4 w-4" /> Back to DMR list
    </Link>
    <PageHeader title={`Display DMR${id ? ` — ${id}` : ""}`} actions={<>
      {row && !proxy.error && !proxy.loading && <InvoiceAttachmentsAction key={String(getPath(row, keyPath))} gateId={String(getPath(row, keyPath))} />}
      <Button variant="outline" onClick={proxy.refresh} disabled={!selectedApi || proxy.loading}>
      <RefreshCw className="h-4 w-4" /> Refresh
    </Button></>} />
    {!selectedApi ? <div className="text-sm text-muted-foreground">No Get DMR API configured. <Link to="/sap/settings" className="text-primary">SAP Settings</Link></div>
      : proxy.loading ? <div role="status" className="flex items-center gap-2 py-8 text-sm"><Loader2 className="h-4 w-4 animate-spin" /> Loading DMR…</div>
      : proxy.error ? <div role="alert" className="rounded-md border border-destructive/40 bg-destructive/10 p-3 text-sm">{proxy.error.message}</div>
      : !row ? <div role="status" className="rounded-md border border-warning/40 bg-warning/10 p-3 text-sm">DR ID "{id}" not found in SAP.</div>
      : <div className="space-y-4">
        <Card>
          <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-2 space-y-0">
            <CardTitle className="text-base">DMR {String(getPath(row, keyPath) ?? id)} — Header</CardTitle>
            <span className="text-sm text-muted-foreground">{String(getPath(row, "gate_status") ?? "—")}</span>
          </CardHeader>
          <CardContent>{model && <DmrHeaderFields model={model} />}</CardContent>
        </Card>
        {itemSchema && <Card>
          <CardHeader><CardTitle className="text-base">Line items</CardTitle></CardHeader>
          <CardContent>{items.length ? <EditableItemsTable schema={itemSchema} parentRow={row} items={items} /> : <div className="text-sm text-muted-foreground">No line items returned by SAP.</div>}</CardContent>
        </Card>}
      </div>}
  </>;
}
