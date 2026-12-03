import type { SapApi } from "./sapApisStore";
import { getPath } from "./getPath";
import { fillSapPath } from "./sapTarget";
import { canWriteGrn, isGrnDisplay } from "./grnActions";
import { countGrnItemLines, resolveGrnRequest, usesConfiguredGrnRequest } from "./grnRequest";
import { missingGrnInputs } from "./grnPostPayload";

export const GRN_PO_GATE_API = "Get GRN Gate IDs By PO Number";
export const GRN_PO_GATE_CONFIG: SapApi = {
  name: GRN_PO_GATE_API, description: "Find eligible Gate IDs for a purchase order.",
  baseUrl: "https://1f674db9-07aa-4869-885b-435d1624cc4c.abap.us10.hana.ondemand.com",
  endpoint: "/sap/opu/odata4/sap/zsb_gate_entry_o4/srvd_a2x/sap/zsd_gate_entry/0001/GateItem?$filter=PoNumber eq '{po_number}' and _Header/GateStatus ne 'GR POSTED' and _Header/GateStatus ne 'SES POSTED'&$select=GateId,ItemNo,PoNumber,PoItem,Material,MaterialDesc,Quantity,OpenQty,Unit,Plant,StorageLocation,Batch&$orderby=GateId,ItemNo",
  method: "GET", auth: "Basic", status: "Active", tag: "Proxy", type: "live",
  autoSync: { enabled: false, frequencyMinutes: 5 }, rowsPath: "value", rowKey: "GateId",
  proxyPath: "/api/odata", scripts: { csrfFetch: false },
  requestHeaderFields: [{ key: "po_number", label: "PO Number", type: "string", required: true, showInForm: true }],
  responseHeaderFields: ["GateId", "ItemNo", "PoNumber", "PoItem", "Material", "MaterialDesc", "Quantity", "OpenQty", "Unit", "Plant", "StorageLocation", "Batch"].map((key) => ({ key, label: key, type: "string", showInTable: true })),
};

export function grnPoSearchPath(api: SapApi, po: string): string {
  if (!po.trim()) throw new Error("Enter a PO Number first.");
  if (api.method !== "GET" || api.status !== "Active") throw new Error(`Activate the GET API ${GRN_PO_GATE_API} in SAP API Settings.`);
  if (!api.endpoint.startsWith("/sap/") || !api.endpoint.includes("{po_number}") || api.endpoint.includes("..")) throw new Error("PO lookup must have a /sap/ endpoint with {po_number} in SAP API Settings.");
  if (/\{(?!po_number\})[^}]+\}/.test(api.endpoint)) throw new Error("PO lookup has an unsupported placeholder.");
  return fillSapPath(api.endpoint, { po_number: po.trim() });
}

export function uniqueGrnGateIds(rows: Record<string, unknown>[], key = "GateId"): string[] {
  return [...new Set(rows.map((row) => String(getPath(row, key) ?? "").trim()).filter(Boolean))];
}

export function singleGrnGate(ids: string[]): string | undefined {
  return ids.length === 1 ? ids[0] : undefined;
}

export function checkGrnSelection(input: { gateId: string; action: string; postApi: SapApi | null; cancelApi: SapApi | null; date: string; rows: Record<string, string | boolean>[] }): string[] {
  const issues: string[] = [];
  if (!input.gateId.trim()) issues.push("Select a Gate ID first.");
  if (!isGrnDisplay(input.action) && !canWriteGrn(input.action)) issues.push("Select an Action first.");
  if (isGrnDisplay(input.action)) return issues;
  const api = input.action === "A04 Cancel" ? input.cancelApi : input.postApi;
  if (canWriteGrn(input.action) && (!api || api.status !== "Active" || api.method !== "POST" || !api.endpoint.includes("{gate_id}"))) issues.push("Configure an active POST API with a Gate ID placeholder for the selected action.");
  if (input.action === "A01 Goods Receipt") {
    if (!countGrnItemLines(input.rows)) issues.push("Select a Gate ID with item lines.");
    if (!usesConfiguredGrnRequest(api) && missingGrnInputs(input.rows).length) issues.push("Enter the required item numbers and storage locations.");
    try {
      const body = resolveGrnRequest(api, input.date, input.rows);
      if (!usesConfiguredGrnRequest(api) && !body.PostingDate) issues.push("Posting Date is required.");
    } catch (e) { issues.push(e instanceof Error ? e.message : String(e)); }
  }
  return [...new Set(issues)];
}