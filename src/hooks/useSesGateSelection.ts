import { useBrandLoading } from "@/hooks/useBrandLoading";
import { scopeKey, useUserScope } from '@/lib/userScope';
import { useEffect, useMemo, useRef, useState } from "react";
import { useGateApis } from "./useGateApis";
import { readSapScoped } from "@/lib/sapConfiguredRead";
import { buildSchemaFromApi } from "@/lib/sapApiSchemas";
import { uniqueGrnGateIds } from "@/lib/grnPoSearch";
import { sesGateItems, sesGatePo, sesGateText } from "@/lib/sesGateData";

/** Service Entry reads all Gates independently of GRN write eligibility. */
export function useSesGateSelection(poNumber: string, editing: boolean) {
  const workspaceKey = scopeKey(useUserScope());
  const { selectedApi } = useGateApis();
  const schema = useMemo(() => selectedApi ? buildSchemaFromApi(selectedApi) : null, [selectedApi]);
  const request = useRef<AbortController | null>(null);
  const [rows, setRows] = useState<Record<string, unknown>[]>([]);
  const [loading, setLoading] = useState(true);
  useBrandLoading(loading, "Loading Service Entry receipts…");
  const [reloadVersion, setReloadVersion] = useState(0);
  const [error, setError] = useState("");
  const [searchedPo, setSearchedPo] = useState("");
  const [gate, setGate] = useState({ id: "", loading: false, error: "", row: null as Record<string, unknown> | null });
  const clearGate = () => setGate({ id: "", loading: false, error: "", row: null });
  const reset = () => { setSearchedPo(""); setError(""); clearGate(); };
  useEffect(() => {
    const controller = new AbortController();
    request.current = controller;
    setRows([]); setError(""); setLoading(true); reset();
    void (async () => {
      try {
        if (!selectedApi) throw new Error("Configure the DMR read API in SAP API Settings.");
        const url = new URL(selectedApi.endpoint, selectedApi.baseUrl || window.location.origin);
        if (schema?.childKey && !url.searchParams.has("$expand")) url.searchParams.set("$expand", schema.childKey);
        const result = await readSapScoped(selectedApi, url.pathname + url.search, controller.signal);
        if (!controller.signal.aborted) setRows(result);
      } catch (e) {
        if (!controller.signal.aborted) setError(e instanceof Error ? e.message : String(e));
      } finally { if (!controller.signal.aborted) setLoading(false); }
    })();
    return () => controller.abort();
    // The configured read alone owns the full, expanded Gate collection.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedApi, schema, reloadVersion, workspaceKey]);
  useEffect(() => {
    setSearchedPo("");
    // Filling the selected Gate's own PO must not clear that selection.
    if (!gate.row || sesGatePo(gate.row, schema?.childKey) !== poNumber) clearGate();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [poNumber]);
  const visible = searchedPo ? rows.filter((row) => sesGatePo(row, schema?.childKey) === searchedPo ||
    sesGateItems(row, schema?.childKey).some((item) => sesGateText(item, "po_number") === searchedPo)) : rows;
  const ids = uniqueGrnGateIds(visible, selectedApi?.rowKey || "gate_id");
  const search = async () => {
    if (!editing || loading) return;
    clearGate();
    if (!poNumber.trim()) { setError("Enter a PO Number first."); return; }
    setError(""); setSearchedPo(poNumber.trim());
  };
  const pick = async (id: string) => {
    if (!editing || loading) return;
    if (!ids.includes(id)) { setGate({ id: "", loading: false, error: "Receipt not found in the configured SAP plant scope.", row: null }); return; }
    const row = visible.find((row) => sesGateText(row, selectedApi?.rowKey || "gate_id") === id);
    if (row) setGate({ id, loading: false, error: "", row });
  };
  const reload = () => setReloadVersion((version) => version + 1);
  return { lookup: { ids, active: !!searchedPo, loading, error }, gate, search, pick, reset, reload, childKey: schema?.childKey };
}
