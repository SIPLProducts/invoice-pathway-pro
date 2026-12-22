import { useAuth } from "@/lib/auth";
import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { Loader2, Search } from "lucide-react";
import { PageHeader } from "@/components/PageHeader";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent } from "@/components/ui/card";
import { ChangeDmrPoReceipt } from "@/components/ChangeDmrPoReceipt";
import { useGateApis } from "@/hooks/useGateApis";
import { useSapProxy } from "@/hooks/useSapProxy";
import { buildSchemaFromApi } from "@/lib/sapApiSchemas";
import { getPath } from "@/lib/getPath";
import { dmrCreateApi } from "@/lib/dmrHeader";
import { InvoiceAttachmentsAction } from "@/components/InvoiceAttachmentsAction";

type Row = Record<string, unknown>;
const norm = (v: unknown) => String(v ?? "").trim().replace(/^0+(?=.)/, "").toLowerCase();

export default function DMRUpdate() {
  const {can} = useAuth();
  const editable = can("dmr_change", "edit");
  const { apis, selectedApi, updateApi, itemUpdateApi } = useGateApis();
  const schema = useMemo(() => (selectedApi ? buildSchemaFromApi(selectedApi) : null), [selectedApi]);
  const proxy = useSapProxy<Row>(selectedApi, schema ?? { proxyPath: "", columns: [] } as never, true);
  const [gateId, setGateId] = useState("");
  const [query, setQuery] = useState("");
  const [fetchVersion, setFetchVersion] = useState(0);

  const keyPath = selectedApi?.keyField ?? selectedApi?.rowKey ?? schema?.rowKey ?? "gate_id";
  const [loaded, setLoaded] = useState<{ query: string; row: Row } | null>(null);
  const matched = useMemo(() => {
    if (!query) return null;
    return proxy.rows.find((r) => norm(getPath(r, keyPath)) === norm(query)) ?? null;
  }, [proxy.rows, query, keyPath]);

  useEffect(() => { if (matched) setLoaded({ query, row: matched }); }, [matched, query]);
  const found = matched ?? (loaded?.query === query ? loaded.row : null);

  const [searched, setSearched] = useState(false);
  useEffect(() => { if (query && !proxy.loading) setSearched(true); }, [proxy.loading, query]);

  const fetchGate = () => {
    const id = gateId.trim();
    if (!id) return;
    setLoaded(null);
    setFetchVersion(value => value + 1);
    setSearched(false);
    setQuery(id);
    proxy.refresh();
  };

  const createHeaderFields = dmrCreateApi(apis)?.requestHeaderFields ?? selectedApi?.requestHeaderFields ?? [];

  return (
    <>
      <PageHeader title="Change DMR" description="Enter a DR ID to load the DMR from SAP, then edit and update it." />
      {!selectedApi ? (
        <div className="rounded-xl border bg-card p-8 text-center text-sm text-muted-foreground">
          No Get DMR API configured. Open <Link to="/sap/settings" className="font-semibold text-primary hover:underline">SAP Settings</Link>.
        </div>
      ) : (
        <div className="space-y-4">
          <Card>
            <CardContent className="flex flex-wrap items-end gap-3 pt-6">
              <div className="w-64">
                <label className="text-sm font-medium" htmlFor="gate-id">DR ID</label>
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
            <div className="rounded-md border border-warning/40 bg-warning/10 px-3 py-2 text-sm">DR ID "{query}" not found in SAP.</div>
          )}

          {found && schema && <>
            <div className="flex justify-end"><InvoiceAttachmentsAction key={String(getPath(found, keyPath))} gateId={String(getPath(found, keyPath))} /></div>
            <ChangeDmrPoReceipt key={`${query}:${fetchVersion}`} row={found} schema={schema}
            headerFields={createHeaderFields} keyPath={keyPath} editable={editable} updateApi={updateApi}
            itemUpdateApi={itemUpdateApi} refresh={() => proxy.refresh()} />
          </>}

        </div>
      )}
    </>
  );
}
