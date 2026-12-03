import { useEffect, useRef, useState } from "react";
import { useGateApis } from "./useGateApis";
import { useGrnPoSearch } from "./useGrnPoSearch";
import { GRN_PO_GATE_API } from "@/lib/grnPoSearch";
import { readSapConfigured } from "@/lib/sapConfiguredRead";
import { getPath } from "@/lib/getPath";

/** Read-only PO/Gate context; never changes Service Entry items or write data. */
export function useSesGateSelection(poNumber: string, editing: boolean) {
  const { apis, selectedApi } = useGateApis();
  const lookup = useGrnPoSearch(apis.find((api) => api.name === GRN_PO_GATE_API));
  const request = useRef<AbortController | null>(null);
  const [gate, setGate] = useState({ id: "", loading: false, error: "", row: null as Record<string, unknown> | null });
  const clearGate = () => {
    request.current?.abort();
    setGate({ id: "", loading: false, error: "", row: null });
  };
  const reset = () => { lookup.reset(); clearGate(); };
  useEffect(() => {
    reset();
    return () => request.current?.abort();
    // The changing PO/read-only state invalidates both independent reads.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [poNumber, editing, selectedApi?.endpoint]);
  const search = async () => {
    if (!editing) return;
    clearGate();
    await lookup.search(poNumber);
  };
  const pick = async (id: string) => {
    if (!editing || !lookup.ids.includes(id)) return;
    request.current?.abort();
    const controller = new AbortController();
    request.current = controller;
    setGate({ id, loading: true, error: "", row: null });
    try {
      if (!selectedApi) throw new Error("Configure the DMR read API in SAP API Settings.");
      const rows = await readSapConfigured(selectedApi, selectedApi.endpoint, controller.signal);
      if (controller.signal.aborted) return;
      const row = rows.find((row) => String(getPath(row, selectedApi.rowKey || "gate_id") ?? "").trim() === id);
      if (!row) throw new Error(`Gate ${id} was not found in the configured DMR read.`);
      setGate({ id, loading: false, error: "", row });
    } catch (error) {
      if (!controller.signal.aborted) setGate({ id, loading: false, error: error instanceof Error ? error.message : String(error), row: null });
    }
  };
  return { lookup, gate, search, pick, reset };
}