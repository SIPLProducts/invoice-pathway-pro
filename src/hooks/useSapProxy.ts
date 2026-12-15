import { useBrandLoading } from "@/hooks/useBrandLoading";
import { scopeRows, scopeKey, useUserScope } from '@/lib/userScope';
import { useReceiptUpdates } from "@/lib/receiptUpdates";
import { logTag } from "@/lib/sapCallLog";
import { ensureSapConnectionLoaded, getSapConnection, useSapConnection } from "@/lib/sapConnection";
import { getSapTargetHeaders } from "@/lib/sapTarget";
import { useCallback, useEffect, useMemo, useState } from "react";
import type { SapApiSchema } from "@/lib/sapApiSchemas";
import type { SapApi } from "@/lib/sapApisStore";
import { getPath } from "@/lib/getPath";
import { readSapConfigured } from "@/lib/sapConfiguredRead";
import {
  getSapSessionHeaders,
  useSapSession,
  markSapSessionActive,
  markSapSessionExpired,
} from "@/lib/sapSession";

export interface SapProxyError {
  message: string;
  code?: string;
  hint?: string;
}

export interface UseSapProxyResult<T = Record<string, unknown>> {
  rows: T[];
  loading: boolean;
  error: SapProxyError | null;
  lastFetched: Date | null;
  proxyConfigured: boolean;
  proxyUrl: string;
  refresh: () => void;
}

/**
 * Resolves the middleware base URL for a given API.
 * Priority: global Connection tab -> api.middleware.url (legacy) -> VITE_SAP_PROXY_URL env -> "".
 */
export function resolveProxyUrl(api?: SapApi | null): string {
  const candidates = [
    getSapConnection().middlewareUrl,
    api?.middleware?.url,
    import.meta.env.VITE_SAP_PROXY_URL as string | undefined,
  ];
  for (const c of candidates) {
    const n = normalizeProxyBase(c);
    if (n) return n;
  }
  return "";
}

/**
 * Callers append paths that already start with `/api/...`, so the base must be
 * the server root. A same-origin value like "/api" (Nginx reverse proxy) or
 * "/" maps to the current site origin; a trailing "/api" is stripped.
 */
export function normalizeProxyBase(raw: string | undefined | null, origin?: string): string {
  let v = (raw ?? "").trim().replace(/\/+$/, "");
  if (!v && !(raw ?? "").trim()) return "";
  v = v.replace(/\/api$/i, "");
  if (/^https?:\/\//i.test(v)) return v;
  const o = origin ?? (typeof window !== "undefined" ? window.location.origin : "");
  return `${o}${v}`.replace(/\/+$/, "");
}

/** Turns a network-level fetch failure into a clear "middleware unreachable" message. */
export function describeFetchError(e: unknown, proxyUrl?: string): string {
  if (e instanceof TypeError) {
    return `Can't reach the middleware${proxyUrl ? ` at ${proxyUrl}` : ""}. Check it is running, the app is open in its own browser tab (local access allowed), and the Proxy Secret matches.`;
  }
  return e instanceof Error ? e.message : String(e);
}

export interface MiddlewareHealth { ok: boolean; message: string }
/** Step 1 of every connection check: can the browser reach the middleware's /api/health? */
export async function checkMiddlewareHealth(base: string): Promise<MiddlewareHealth> {
  if (!base) return { ok: false, message: "No middleware URL set." };
  const ctrl = new AbortController();
  const t = setTimeout(() => ctrl.abort(), 5000);
  try {
    const res = await fetch(`${base}/api/health`, {
      headers: { Accept: "application/json", "ngrok-skip-browser-warning": "true" },
      signal: ctrl.signal,
    });
    const ngrokErr = res.headers.get("ngrok-error-code");
    const text = await res.text();
    if (ngrokErr === "ERR_NGROK_8012" || /ERR_NGROK_8012/.test(text)) {
      return { ok: false, message: "ngrok is online but can't reach the middleware on your PC — start the middleware and run ngrok with: ngrok http 127.0.0.1:8080" };
    }
    if (ngrokErr) return { ok: false, message: `ngrok error ${ngrokErr} — check the ngrok window.` };
    let data: { ok?: boolean } | null = null;
    try { data = JSON.parse(text); } catch { /* not json */ }
    if (res.ok && data?.ok) return { ok: true, message: "Middleware reachable" };
    return { ok: false, message: `Middleware answered HTTP ${res.status} but not as expected — check the URL points to the middleware.` };
  } catch (e) {
    if ((e as Error)?.name === "AbortError") return { ok: false, message: `No answer from ${base} within 5 s.` };
    if (/ngrok/i.test(base)) {
      return { ok: false, message: "ngrok didn't pass the call through. Check the middleware is running and start ngrok with: ngrok http 127.0.0.1:8080 — then open " + base + "/api/health in a new tab; it should show {\"ok\":true}." };
    }
    return { ok: false, message: describeFetchError(e, base) };
  } finally {
    clearTimeout(t);
  }
}

/** Shared proxy secret: global Connection tab first, then the API's own (legacy). */
export function resolveProxySecret(api?: SapApi | null): string {
  return getSapConnection().proxySecret || api?.middleware?.secret || "";
}

export function useSapProxy<T = Record<string, unknown>>(
  api: SapApi | null | undefined,
  schema: SapApiSchema,
  configuredRead = false,
): UseSapProxyResult<T> {
  const workspace = useUserScope();
  const workspaceKey = scopeKey(workspace);
  const conn = useSapConnection();
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const proxyUrl = useMemo(() => resolveProxyUrl(api), [api, conn.middlewareUrl]);
  const proxyConfigured = Boolean(proxyUrl);
  // Global Connection & Credentials secret first (same as create/update/test).
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const secret = useMemo(() => resolveProxySecret(api), [api, conn.proxySecret]);
  const session = useSapSession();
  const sessionKey = session ? `${session.jsessionid}|${session.vcapId}` : "";

  const [rows, setRows] = useState<T[]>([]);
  const [loading, setLoading] = useState(false);
  useBrandLoading(loading && proxyConfigured, "Loading SAP records…");
  const [error, setError] = useState<SapProxyError | null>(null);
  const [lastFetched, setLastFetched] = useState<Date | null>(null);
  const [tick, setTick] = useState(0);

  const refresh = useCallback(() => setTick((t) => t + 1), []);
  useReceiptUpdates(refresh);

  useEffect(() => {
    if (!proxyConfigured) return;
    let cancelled = false;
    const controller = new AbortController();
    setRows([]);
    const run = async () => {
      setLoading(true);
      setError(null);
      try {
        // Make sure the shared proxy secret is loaded for this signed-in user first.
        await ensureSapConnectionLoaded();
        if (cancelled) return;
        if (configuredRead) {
          if (!api) throw new Error("Configure the DMR list API first.");
          const complete = await readSapConfigured({ ...api, rowsPath: schema.rowsPath }, api.endpoint, controller.signal);
          if (!cancelled) {
            setRows(scopeRows(complete, api, workspace) as T[]);
            setLastFetched(new Date());
          }
          return;
        }
        const liveSecret = resolveProxySecret(api) || secret;
        const headers: Record<string, string> = {
          Accept: "application/json",
          "ngrok-skip-browser-warning": "true",
          ...getSapSessionHeaders(),
          ...getSapTargetHeaders(api),
        };
        if (liveSecret) headers["x-proxy-secret"] = liveSecret;
        Object.assign(headers, logTag(api?.name, "fetch"));
        const res = await fetch(`${proxyUrl}${schema.proxyPath}`, { headers, signal: controller.signal, credentials: "omit" });
        const text = await res.text();
        const ct = res.headers.get("content-type") ?? "";
        if (ct.includes("text/html") || /^\s*<(!doctype|html)/i.test(text)) {
          throw {
            message:
              "Middleware returned HTML (likely ngrok warning page or wrong URL). Open the middleware URL once in a new tab to clear the warning, or check the URL is correct.",
            code: "middleware_html",
          } as SapProxyError;
        }
        let data: unknown = null;
        try {
          data = text ? JSON.parse(text) : null;
        } catch {
          throw {
            message: `Non-JSON response from middleware (${res.status}): ${text.slice(0, 200)}`,
            code: "non_json",
          } as SapProxyError;
        }
        if (!res.ok) {
          if (res.status === 401 || res.status === 403) markSapSessionExpired();
          const errObj = data as {
            error?: {
              message?: string;
              code?: string;
              hint?: string;
              details?: Array<{ message?: string; target?: string }>;
            };
          } | null;
          if (errObj?.error?.code === "sap_auth_redirect") markSapSessionExpired();
          const detail =
            Array.isArray(errObj?.error?.details) && errObj?.error?.details?.[0]?.message
              ? errObj?.error?.details?.[0]?.message
              : null;
          throw {
            message: detail || errObj?.error?.message || `HTTP ${res.status}`,
            code: errObj?.error?.code,
            hint: errObj?.error?.hint,
          } as SapProxyError;
        }
        markSapSessionActive();
        const collection = schema.rowsPath
          ? (getPath(data, schema.rowsPath) as T[])
          : ((Array.isArray(data) ? data : [data]) as T[]);
        if (!cancelled) {
          setRows(scopeRows(Array.isArray(collection) ? collection : [], api, workspace));
          setLastFetched(new Date());
        }
      } catch (e) {
        if (!cancelled) {
          if (e instanceof TypeError) {
            // Network-level failure: the browser could not reach the middleware at all.
            setError({
              code: "middleware_unreachable",
              message: `Can't reach the middleware at ${proxyUrl}`,
              hint:
                "Check: 1) the middleware is running (npm start) · 2) the app is open in its own browser tab (not inside the editor) and Chrome's \"access other apps on this device\" prompt was allowed · 3) Proxy Secret in Connection & Credentials matches PROXY_SECRET in middleware .env.",
            });
          } else if (e && typeof e === "object" && "message" in (e as object)) {
            setError(e as SapProxyError);
          } else {
            setError({ message: e instanceof Error ? e.message : String(e) });
          }
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    };
    run();
    return () => {
      cancelled = true;
      controller.abort();
    };
  }, [proxyUrl, proxyConfigured, secret, schema.proxyPath, schema.rowsPath, tick, sessionKey, api?.endpoint, workspaceKey, configuredRead]);

  const visibleRows = useMemo(() => scopeRows(rows, api, workspace), [rows, api, workspaceKey]);
  return { rows: visibleRows, loading, error, lastFetched, proxyConfigured, proxyUrl, refresh };
}
