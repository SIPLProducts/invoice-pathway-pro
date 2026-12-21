import { useBrandLoading } from "@/hooks/useBrandLoading";
import { useWorkspaceEdits } from '@/lib/workspaceEdits';
import { useState } from "react";
import { logTag } from "@/lib/sapCallLog";
import { getSapTargetHeaders } from "@/lib/sapTarget";
import type { SapApi } from "@/lib/sapApisStore";
import { resolveProxyUrl, resolveProxySecret, describeFetchError } from "./useSapProxy";
import { getSapSessionHeaders, markSapSessionActive, markSapSessionExpired } from "@/lib/sapSession";
import type { ItemChange } from "@/lib/itemsBatch";

export interface BatchResult {
  ok: boolean;
  parts?: unknown[];
  error?: string;
}

/** Saves several line items in one SAP $batch call through the middleware. */
export function useSapItemsBatch(api: SapApi | null | undefined) {
  const [loading, setLoading] = useState(false);
  useBrandLoading(loading, "Updating line items in SAP…", 10);
  useWorkspaceEdits(false, loading);
  const proxyUrl = resolveProxyUrl(api);
  const secret = resolveProxySecret(api);
  const path = api?.updateEndpoint || "/api/gate/batch";

  const submit = async (body: { gateId: string; header?: Record<string, unknown>; items: ItemChange[] }, targetHeaders?: Record<string, string>): Promise<BatchResult> => {
    if (!proxyUrl) return { ok: false, error: "Middleware URL not set. Open SAP Settings and set the Node.js Middleware URL." };
    if (body.items.length === 0 && !Object.keys(body.header ?? {}).length) return { ok: false, error: "Nothing changed — no fields to send." };
    setLoading(true);
    try {
      const headers: Record<string, string> = {
        "Content-Type": "application/json",
        Accept: "application/json",
        "ngrok-skip-browser-warning": "true",
        ...getSapSessionHeaders(),
        ...getSapTargetHeaders(api),
        ...targetHeaders,
        ...logTag(api?.name),
      };
      if (secret) headers["x-proxy-secret"] = secret;
      const res = await fetch(`${proxyUrl}${path}`, { method: "POST", headers, body: JSON.stringify(body) });
      const text = await res.text();
      let data: { parts?: unknown[]; error?: { message?: string; code?: string } } | null = null;
      try { data = text ? JSON.parse(text) : null; } catch { data = null; }
      if (!res.ok) {
        if (res.status === 401 || res.status === 403) markSapSessionExpired();
        return { ok: false, error: data?.error?.message || data?.error?.code || `HTTP ${res.status}` };
      }
      markSapSessionActive();
      return { ok: true, parts: data?.parts ?? [] };
    } catch (e) {
      return { ok: false, error: describeFetchError(e, proxyUrl) };
    } finally {
      setLoading(false);
    }
  };

  return { submit, loading, proxyConfigured: Boolean(proxyUrl) };
}
