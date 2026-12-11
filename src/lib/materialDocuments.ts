import type { SapApi } from "./sapApisStore";
import { getPath } from "./getPath";
import { plantProperty, rowInScope, scopePlantValue, type UserScope } from "./userScope";

export const ALL_MAT_DOC_API = "Get All Material Documents";
export const GATE_MAT_DOC_API = "Get Material Documents By Gate ID";
const previousEndpoint = "/sap/opu/odata4/sap/zsb_gatematdoc_o4/srvd/sap/zsd_gatematdoc/0001/ZC_GateMatDoc";
const endpoint = previousEndpoint.replace("/srvd/", "/srvd_a2x/");
const specificEndpoint = endpoint;
const primaryHost = "https://1f674db9-07aa-4869-885b-435d1624cc4c.abap.us10.hana.ondemand.com";
const fields = [
  ["MaterialDoc", "Material Doc"], ["MaterialDocYear", "Year"], ["MaterialDocItem", "Item"],
  ["GateId", "Gate ID"], ["PostingDate", "Posting Date"], ["CreatedBy", "Created By"], ["CreatedAt", "Created At"],
  ["CancelRefDoc", "Cancel Ref Doc"], ["CancelRefYear", "Cancel Ref Year"],
];
export const MATERIAL_DOCUMENT_APIS: SapApi[] = [ALL_MAT_DOC_API, GATE_MAT_DOC_API].map((name) => ({
  name,
  description: name === ALL_MAT_DOC_API ? "Read all SAP material-document items." : "Read SAP material-document items for an entered Gate ID.",
  baseUrl: primaryHost,
  endpoint: name === ALL_MAT_DOC_API ? endpoint : `${specificEndpoint}?$filter=GateId eq '{gate_id}'`,
  method: "GET", auth: "Basic", status: "Active", tag: "Proxy", type: "live",
  autoSync: { enabled: false, frequencyMinutes: 5 }, rowsPath: "value", rowKey: "MaterialDoc",
  proxyPath: "/api/odata", scripts: { csrfFetch: false },
  responseHeaderFields: fields.map(([key, label]) => ({ key, label, type: key === "PostingDate" ? "date" : "string", showInTable: true })),
  middleware: { url: "", secret: "", connectionMode: "Via Proxy Server" },
}));

export type MaterialDocumentMode = "all" | "specific";
/** Refresh only recognized previous all-document defaults, preserving custom targets. */
export function refreshAllMaterialDocumentConfig(api: SapApi): SapApi {
  const previousHosts = [primaryHost, "https://dde5e873-b32e-4495-9700-5a705108a5a6.abap.us10.hana.ondemand.com"];
  if (api.name !== ALL_MAT_DOC_API || !previousHosts.includes(api.baseUrl) || ![previousEndpoint, `${previousEndpoint}?`].includes(api.endpoint)) return api;
  return { ...api, baseUrl: primaryHost, endpoint };
}

/** Refresh known previous defaults only; custom targets and all-document reads stay untouched. */
export function refreshSpecificMaterialDocumentConfig(api: SapApi): SapApi {
  const previousHosts = [primaryHost, "https://dde5e873-b32e-4495-9700-5a705108a5a6.abap.us10.hana.ondemand.com"];
  const previousSpecificEndpoint = `${previousEndpoint}?$filter=GateId eq '{gate_id}'`;
  if (api.name !== GATE_MAT_DOC_API || !previousHosts.includes(api.baseUrl) || api.endpoint !== previousSpecificEndpoint) return api;
  return { ...api, baseUrl: primaryHost, endpoint: `${specificEndpoint}?$filter=GateId eq '{gate_id}'` };
}

export function materialDocumentRequest(mode: MaterialDocumentMode, gateId: string) {
  return mode === "all" ? { apiName: ALL_MAT_DOC_API, gateId: "" } : gateId.trim() ? { apiName: GATE_MAT_DOC_API, gateId: gateId.trim() } : null;
}

export function materialDocumentPath(api: Pick<SapApi, "endpoint">, gateId?: string): string {
  const raw = api.endpoint.trim();
  if (!raw.startsWith("/sap/") || raw.includes("..")) throw new Error("Material-document API must use a /sap/ service path.");
  if (raw.includes("{gate_id}") && !gateId?.trim()) throw new Error("Enter a Gate ID first.");
  const filled = raw.replace(/\{gate_id\}/g, () => encodeURIComponent((gateId ?? "").trim().replace(/'/g, "''")));
  if (/\{[^}]+\}/.test(filled)) throw new Error("Material-document API has an unsupported placeholder.");
  return filled.replace(/ /g, "%20");
}

export function materialDocumentKey(row: Record<string, unknown>): string {
  return JSON.stringify(["MaterialDoc", "MaterialDocYear", "MaterialDocItem", "GateId"].map((key) => String(getPath(row, key) ?? "")));
}

export function readMaterialDocumentPage(data: unknown, rowsPath = "value") {
  const raw = getPath(data, rowsPath);
  if (!Array.isArray(raw)) throw new Error("SAP did not return a material-document list.");
  const rows = raw.filter((row): row is Record<string, unknown> => !!row && typeof row === "object" && !Array.isArray(row));
  const next = data && typeof data === "object" && "@odata.nextLink" in data ? data["@odata.nextLink"] : null;
  return { rows, next: typeof next === "string" ? next : null };
}

/** Follow only links inside the configured service on the configured SAP host. */
export function materialDocumentNextPath(next: string, currentPath: string, baseUrl: string): string {
  const base = new URL(baseUrl);
  const current = new URL(currentPath, base);
  const resolved = new URL(next, current);
  const service = current.pathname.slice(0, current.pathname.lastIndexOf("/") + 1);
  if (resolved.origin !== base.origin || !resolved.pathname.startsWith(service) || resolved.username || resolved.password) {
    throw new Error("SAP returned a pagination link outside the configured service.");
  }
  return resolved.pathname + resolved.search;
}

/** Material documents carry no plant property: the Gate ID's first four characters are the plant code. */
export function materialDocumentPlant(row: Record<string, unknown>, path?: string): string {
  const direct = scopePlantValue(row, path);
  if (direct) return direct;
  const gateId = String(getPath(row, "GateId") ?? "").trim();
  return gateId.length >= 4 ? gateId.slice(0, 4) : "";
}

/** Presentation-only plant scope for material documents; returned rows are never modified. */
export function scopeMaterialDocuments<T extends Record<string, unknown>>(rows: T[], api: SapApi | null | undefined, scope: UserScope | null): T[] {
  const path = plantProperty(api);
  return rows.filter((row) => {
    if (!scope) return true;
    if (!scope.ready || !scope.plant || !scope.role) return false;
    if (scopePlantValue(row, path)) return rowInScope(row, scope, path);
    return materialDocumentPlant(row, path) === scope.plant.code.trim();
  });
}
