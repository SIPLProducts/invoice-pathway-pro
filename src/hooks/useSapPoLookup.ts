import { logTag } from "@/lib/sapCallLog";
import { useBrandLoading } from './useBrandLoading';
import { useCallback, useMemo, useRef, useState } from "react";
import { getPath } from "@/lib/getPath";
import { resolveProxyUrl, resolveProxySecret, describeFetchError } from "@/hooks/useSapProxy";
import { useSapApis, type SapApi } from "@/lib/sapApisStore";
import {
  getSapSessionHeaders,
  markSapSessionActive,
  markSapSessionExpired,
} from "@/lib/sapSession";
import { getSapTargetHeaders, fillSapPath } from "@/lib/sapTarget";
import { ensureSapConnectionLoaded } from "@/lib/sapConnection";

export type PoLine = Record<string, string | number | boolean | null>;

export interface UseSapPoLookupResult {
  api: SapApi | undefined;
  ready: boolean;
  lines: PoLine[];
  loading: boolean;
  /** Human-readable error (middleware/config/network). */
  error: string | null;
  /** True when the PO simply does not exist (404 or empty result). */
  notFound: boolean;
  lookup: (poNumber: string) => Promise<void>;
  reset: () => void;
}

/** Finds the configured "Get PO Details" API (falls back to any PO-shaped entry). */
export function usePoDetailsApi(): SapApi | undefined {
  const apis = useSapApis();
  return useMemo(() => {
    const exact = apis.find((a) => /get[_ ]?po[_ ]?details/i.test(a.name));
    if (exact) return exact;
    return apis.find((a) => /\bpo\b|purchase[_ ]?order/i.test(a.name));
  }, [apis]);
}

export function useSapPoLookup(): UseSapPoLookupResult {
  const api = usePoDetailsApi();
  const [lines, setLines] = useState<PoLine[]>([]);
  const [loading, setLoading] = useState(false);
  useBrandLoading(loading, 'Loading purchase order details…');
  const [error, setError] = useState<string | null>(null);
  const [notFound, setNotFound] = useState(false);
  const reqId = useRef(0);

  const reset = useCallback(() => {
    reqId.current += 1;
    setLines([]);
    setError(null);
    setNotFound(false);
    setLoading(false);
  }, []);

  const lookup = useCallback(
    async (poNumber: string) => {
      const po = poNumber.trim();
      const id = ++reqId.current;
      setLines([]);
      setNotFound(false);
      setError(null);

      if (!po) {
        setError("Enter a PO Number first.");
        return;
      }
      if (!api) {
        setError('No "Get PO Details" API configured. Open SAP Settings to add it.');
        return;
      }
      // Prefer the SAP endpoint configured in SAP API Settings (sent as-is to the
      // middleware's generic OData route). Fall back to a custom proxy path.
      const sapEndpoint = (api.endpoint ?? "").trim();
      const useOdata = sapEndpoint.startsWith("/sap/");
      const template = api.proxyPath || api.listEndpoint || "";
      const path = useOdata
        ? "/api/odata"
        : template.includes("{po_number}")
          ? template.replace("{po_number}", encodeURIComponent(po))
          : `${template.replace(/\/$/, "")}/${encodeURIComponent(po)}`;

      setLoading(true);
      try {
        // Both OCR and manual entry must use the saved connection, not an
        // empty or stale browser cache while its authenticated read is pending.
        const connectionLoaded = await ensureSapConnectionLoaded();
        if (id !== reqId.current) return;
        if (!connectionLoaded) {
          throw new Error("Could not load saved SAP connection settings. Check Connection & Credentials and retry Enter.");
        }
        const proxyUrl = resolveProxyUrl(api);
        if (!proxyUrl) {
          throw new Error("Middleware URL not set — open SAP Settings → Get PO Details.");
        }
        const headers: Record<string, string> = {
          Accept: "application/json",
          "ngrok-skip-browser-warning": "true",
          ...getSapSessionHeaders(),
          ...getSapTargetHeaders(api),
        };
        if (useOdata) headers["x-sap-path"] = fillSapPath(sapEndpoint, { po_number: po });
        { const s = resolveProxySecret(api); if (s) headers["x-proxy-secret"] = s; }
        Object.assign(headers, logTag(api?.name, "lookup"));

        const res = await fetch(`${proxyUrl}${path}`, { headers });
        const text = await res.text();
        const ct = res.headers.get("content-type") ?? "";
        if (ct.includes("text/html") || /^\s*<(!doctype|html)/i.test(text)) {
          throw new Error(
            "Middleware returned HTML (likely ngrok warning page or wrong URL). Open the middleware URL once in a new tab, or check the URL.",
          );
        }
        let data: unknown = null;
        try {
          data = text ? JSON.parse(text) : null;
        } catch {
          throw new Error(`Non-JSON response from middleware (${res.status}).`);
        }

        const errObj = data as { error?: { message?: string; code?: string } } | null;
        if (res.status === 404) {
          // A middleware-generated 404 (missing route) carries an error envelope
          // with code "not_found" — show the real message instead of "PO Number
          // not found". A SAP-side 404 (code "sap_error" / no envelope) means the
          // PO really does not exist.
          if (errObj?.error?.code === "not_found") {
            throw new Error(
              `${errObj.error.message} — the middleware has no route for this request. Copy the latest middleware/src files and restart node server.js.`,
            );
          }
          if (id === reqId.current) setNotFound(true);
          return;
        }
        if (!res.ok) {
          if (res.status === 401 || res.status === 403) markSapSessionExpired();
          if (errObj?.error?.code === "sap_auth_redirect") markSapSessionExpired();
          throw new Error(errObj?.error?.message || `HTTP ${res.status}`);
        }

        markSapSessionActive();
        const rowsPath = api.rowsPath;
        const raw = rowsPath ? getPath(data, rowsPath) : data;
        const collection = Array.isArray(raw) ? raw : raw ? [raw] : [];
        if (id !== reqId.current) return;
        if (collection.length === 0) setNotFound(true);
        else setLines(collection as PoLine[]);
      } catch (e) {
        if (id === reqId.current) setError(describeFetchError(e, resolveProxyUrl(api)));
      } finally {
        if (id === reqId.current) setLoading(false);
      }
    },
    [api],
  );

  return { api, ready: Boolean(api && resolveProxyUrl(api)), lines, loading, error, notFound, lookup, reset };
}
