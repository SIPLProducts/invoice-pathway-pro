import { useBrandLoading } from "@/hooks/useBrandLoading";
import { scopeKey, useUserScope } from '@/lib/userScope';
import { useEffect, useRef, useState } from "react";
import type { SapApi } from "@/lib/sapApisStore";
import { GRN_PO_GATE_API, grnPoSearchPath, uniqueGrnGateIds } from "@/lib/grnPoSearch";
import { readSapScoped } from "@/lib/sapConfiguredRead";

export function useGrnPoSearch(api: SapApi | undefined) {
  const workspaceKey = scopeKey(useUserScope());
  const [state, setState] = useState({ active: false, loading: false, ids: [] as string[], error: "" });
  useBrandLoading(state.loading, "Searching purchase order…");
  const request = useRef<AbortController | null>(null);
  useEffect(() => () => request.current?.abort(), []);
  useEffect(() => { request.current?.abort(); setState({ active: false, loading: false, ids: [], error: "" }); }, [workspaceKey]);
  const reset = () => {
    request.current?.abort();
    setState({ active: false, loading: false, ids: [], error: "" });
  };
  const search = async (po: string) => {
    request.current?.abort();
    const controller = new AbortController();
    request.current = controller;
    setState({ active: true, loading: true, ids: [], error: "" });
    try {
      if (!api) throw new Error(`Configure ${GRN_PO_GATE_API} in SAP API Settings.`);
      const rows = await readSapScoped(api, grnPoSearchPath(api, po), controller.signal);
      if (controller.signal.aborted) return;
      const ids = uniqueGrnGateIds(rows, api.rowKey || "GateId");
      setState({ active: true, loading: false, ids, error: "" });
      return ids;
    } catch (e) {
      if (!controller.signal.aborted) setState({ active: true, loading: false, ids: [], error: e instanceof Error ? e.message : String(e) });
    }
  };
  return { ...state, search, reset };
}