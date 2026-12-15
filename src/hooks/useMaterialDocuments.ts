import { useBrandLoading } from "@/hooks/useBrandLoading";
import { scopeKey, useUserScope } from '@/lib/userScope';
import { useReceiptUpdates } from "@/lib/receiptUpdates";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useSapApis } from "@/lib/sapApisStore";
import { ensureSapConnectionLoaded, useSapConnection } from "@/lib/sapConnection";
import { getSapTargetHeaders } from "@/lib/sapTarget";
import { logTag } from "@/lib/sapCallLog";
import { ALL_MAT_DOC_API, GATE_MAT_DOC_API, materialDocumentKey, materialDocumentNextPath, materialDocumentPath, materialDocumentRequest, readMaterialDocumentPage, scopeMaterialDocuments, type MaterialDocumentMode } from "@/lib/materialDocuments";
import { describeFetchError, resolveProxySecret, resolveProxyUrl } from "./useSapProxy";

export function useMaterialDocuments() {
  const scope = useUserScope();
  const workspaceKey = scopeKey(scope);
  const apis = useSapApis();
  const connection = useSapConnection();
  const allApi = useMemo(() => apis.find((a) => a.name === ALL_MAT_DOC_API), [apis]);
  const gateApi = useMemo(() => apis.find((a) => a.name === GATE_MAT_DOC_API), [apis]);
  const [rows, setRows] = useState<Record<string, unknown>[]>([]);
  const [loading, setLoading] = useState(false);
  useBrandLoading(loading, "Loading material documents…");
  const [error, setError] = useState<string | null>(null);
  const [gateId, setGateId] = useState("");
  const [mode, setMode] = useState<MaterialDocumentMode>("all");
  const [lastFetched, setLastFetched] = useState<Date | null>(null);
  const request = useRef<AbortController | null>(null);

  const load = useCallback(async (selectedMode: MaterialDocumentMode, gate = "") => {
    request.current?.abort();
    const controller = new AbortController();
    request.current = controller;
    const selection = materialDocumentRequest(selectedMode, gate);
    setGateId(selection?.gateId ?? ""); setRows([]); setError(null); setLastFetched(null); setLoading(Boolean(selection));
    if (!selection) return;
    const api = selection.apiName === GATE_MAT_DOC_API ? gateApi : allApi;
    let proxy = "";
    try {
      if (!api || api.status !== "Active") throw new Error(`Activate ${selection.apiName} in API Settings.`);
      await ensureSapConnectionLoaded();
      if (controller.signal.aborted) return;
      proxy = resolveProxyUrl(api);
      if (!proxy) throw new Error("Set the middleware URL in Connection & Credentials first.");
      let path: string | null = materialDocumentPath(api, selection.gateId);
      const accumulated = new Map<string, Record<string, unknown>>();
      const visited = new Set<string>();
      while (path) {
        if (visited.has(path)) throw new Error("SAP returned a repeated pagination link.");
        visited.add(path);
        const headers: Record<string, string> = {
          Accept: "application/json", "ngrok-skip-browser-warning": "true",
          ...getSapTargetHeaders(api), "x-sap-path": path, ...logTag(api.name, "fetch"),
        };
        const secret = resolveProxySecret(api);
        if (selectedMode === "specific" && api.baseUrl) headers["x-sap-read-origin"] = new URL(api.baseUrl).origin;
        if (secret) headers["x-proxy-secret"] = secret;
        const response = await fetch(`${proxy}/api/odata`, { headers, signal: controller.signal });
        const text = await response.text();
        let data: unknown;
        try { data = JSON.parse(text); } catch { throw new Error(`Middleware returned a non-JSON response (HTTP ${response.status}). Check the middleware URL.`); }
        if (!response.ok) {
          const message = getErrorMessage(data);
          throw new Error(message || `SAP request failed (HTTP ${response.status}).`);
        }
        const page = readMaterialDocumentPage(data, api.rowsPath);
        for (const row of page.rows) accumulated.set(materialDocumentKey(row), row);
        path = page.next ? materialDocumentNextPath(page.next, path, api.baseUrl || connection.sapHost) : null;
      }
      if (!controller.signal.aborted) { setRows(scopeMaterialDocuments([...accumulated.values()], api, scope)); setLastFetched(new Date()); }
    } catch (e) {
      if (!controller.signal.aborted) setError(describeFetchError(e, proxy));
    } finally {
      if (!controller.signal.aborted) setLoading(false);
    }
  }, [allApi, gateApi, connection.sapHost, workspaceKey]);

  const currentGate = useRef("");
  currentGate.current = gateId;
  useReceiptUpdates(() => void load(mode, currentGate.current));
  useEffect(() => { void load(mode, currentGate.current); return () => request.current?.abort(); }, [load, mode]);
  const selectMode = (next: MaterialDocumentMode, enteredGate = "") => {
    currentGate.current = next === "specific" ? enteredGate.trim() : "";
    setGateId(currentGate.current);
    setMode(next);
  };
  const visibleRows = useMemo(() => scopeMaterialDocuments(rows, mode === "all" ? allApi : gateApi, scope), [rows, mode, allApi, gateApi, workspaceKey]);
  return { rows: visibleRows, loading, error, gateId, mode, selectMode, lastFetched, load: (gate: string) => load(mode, gate), refresh: () => load(mode, gateId) };
}

function getErrorMessage(data: unknown): string {
  if (!data || typeof data !== "object" || !("error" in data)) return "";
  const error = data.error;
  if (!error || typeof error !== "object" || !("message" in error)) return typeof error === "string" ? error : "";
  const message = error.message;
  if (typeof message === "string") return message;
  if (message && typeof message === "object" && "value" in message) return String(message.value);
  return "";
}