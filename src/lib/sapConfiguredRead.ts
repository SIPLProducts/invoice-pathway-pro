import { getUserScope, scopeKey, scopeRows } from './userScope';
import type { SapApi } from "./sapApisStore";
import { ensureSapConnectionLoaded, getSapConnection } from "./sapConnection";
import { getSapTargetHeaders } from "./sapTarget";
import { logTag } from "./sapCallLog";
import { getPath } from "./getPath";
import { materialDocumentNextPath } from "./materialDocuments";
import { resolveProxySecret, resolveProxyUrl } from "@/hooks/useSapProxy";

/** Cookie-free configured GET, including service-scoped pagination. */
export async function readSapConfigured(api: SapApi, initialPath: string, signal: AbortSignal): Promise<Record<string, unknown>[]> {
  if (api.method !== "GET" || api.status !== "Active") throw new Error(`Activate the GET API ${api.name} in SAP API Settings.`);
  if (!initialPath.startsWith("/sap/") || initialPath.includes("..") || /\{[^}]+\}/.test(initialPath)) throw new Error("Configure a complete /sap/ read endpoint in SAP API Settings.");
  await ensureSapConnectionLoaded();
  if (signal.aborted) throw new DOMException("Read aborted", "AbortError");
  const base = resolveProxyUrl(api);
  if (!base) throw new Error("Set the middleware URL in Connection & Credentials first.");
  const rows: Record<string, unknown>[] = [];
  const visited = new Set<string>();
  let path: string | null = initialPath.replace(/ /g, "%20");
  while (path) {
    if (visited.has(path)) throw new Error("SAP returned a repeated pagination link.");
    visited.add(path);
    const headers: Record<string, string> = { Accept: "application/json", "ngrok-skip-browser-warning": "true", ...getSapTargetHeaders(api), "x-sap-path": path, ...logTag(api.name, "lookup") };
    const secret = resolveProxySecret(api);
    if (secret) headers["x-proxy-secret"] = secret;
    if (api.baseUrl) headers["x-sap-read-origin"] = new URL(api.baseUrl).origin;
    const response = await fetch(`${base}/api/odata`, { headers, signal, credentials: "omit" });
    const text = await response.text();
    let data: unknown;
    try { data = JSON.parse(text); } catch { throw new Error(`Middleware returned non-JSON (HTTP ${response.status}). Check the middleware URL.`); }
    if (!response.ok) {
      const message = getPath(data, "error.message");
      throw new Error(typeof message === "string" ? message : String(getPath(data, "error.message.value") ?? `SAP read failed (HTTP ${response.status}).`));
    }
    const collection = getPath(data, api.rowsPath || "value");
    if (!Array.isArray(collection)) throw new Error("SAP did not return a list for the configured response path.");
    rows.push(...collection.filter((row): row is Record<string, unknown> => !!row && typeof row === "object" && !Array.isArray(row)));
    const next = data && typeof data === "object" && "@odata.nextLink" in data ? data["@odata.nextLink"] : null;
    path = typeof next === "string" ? materialDocumentNextPath(next, path, api.baseUrl || getSapConnection().sapHost) : null;
  }
  return rows;
}
/** Workspace read; the unscoped reader remains available for complete validation/settings reads. */
export async function readSapScoped(api: SapApi, path: string, signal: AbortSignal) {
  const scope = getUserScope();
  if (scope && (!scope.ready || !scope.plant || !scope.role)) return [];
  const rows = await readSapConfigured(api, path, signal);
  if (signal.aborted || scopeKey(scope) !== scopeKey(getUserScope())) throw new DOMException('Workspace changed', 'AbortError');
  return scopeRows(rows, api, scope);
}
