import { useBrandLoading } from "@/hooks/useBrandLoading";
import { scopeRows, scopeKey, useUserScope } from '@/lib/userScope';
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useSapApis } from "@/lib/sapApisStore";
import { ALL_PO_LIST_API } from "@/lib/allPoList";
import { readSapScoped } from "@/lib/sapConfiguredRead";

export function useAllPoList() {
  const scope = useUserScope();
  const workspaceKey = scopeKey(scope);
  const apis = useSapApis();
  const api = apis.find((entry) => entry.name === ALL_PO_LIST_API);
  const request = useRef<AbortController | null>(null);
  const [state, setState] = useState({ rows: [] as Record<string, unknown>[], loading: true, error: "", lastFetched: null as Date | null });
  useBrandLoading(state.loading, "Loading purchase orders…");
  const refresh = useCallback(async () => {
    request.current?.abort();
    const controller = new AbortController();
    request.current = controller;
    setState({ rows: [], loading: true, error: "", lastFetched: null });
    try {
      if (!api) throw new Error(`Configure ${ALL_PO_LIST_API} in SAP API Settings.`);
      const rows = await readSapScoped(api, api.endpoint, controller.signal);
      if (!controller.signal.aborted) setState({ rows, loading: false, error: "", lastFetched: new Date() });
    } catch (error) {
      if (!controller.signal.aborted) setState({ rows: [], loading: false, error: error instanceof Error ? error.message : String(error), lastFetched: null });
    }
  }, [api, workspaceKey]);
  useEffect(() => { void refresh(); return () => request.current?.abort(); }, [refresh]);
  const visibleRows = useMemo(() => scopeRows(state.rows, api, scope), [state.rows, api, workspaceKey]);
  return { ...state, rows: visibleRows, api, refresh };
}