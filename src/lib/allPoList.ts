import type { SapApi } from "./sapApisStore";
import { getPath } from "./getPath";

export const ALL_PO_LIST_API = "Get All PO List";
export const ALL_PO_LIST_CONFIG: SapApi = {
  name: ALL_PO_LIST_API,
  description: "Purchase order item records excluding GR POSTED and SES POSTED Gates.",
  baseUrl: "https://1f674db9-07aa-4869-885b-435d1624cc4c.abap.us10.hana.ondemand.com",
  endpoint: "/sap/opu/odata4/sap/zsb_gate_entry_o4/srvd_a2x/sap/zsd_gate_entry/0001/GateItem?$filter=_Header/GateStatus ne 'GR POSTED' and _Header/GateStatus ne 'SES POSTED'&$select=GateId,ItemNo,PoNumber,PoItem,Material,MaterialDesc,Quantity,OpenQty,Unit,Plant,StorageLocation,Batch&$orderby=GateId,ItemNo",
  method: "GET", auth: "Basic", status: "Active", tag: "Proxy", type: "live",
  autoSync: { enabled: false, frequencyMinutes: 5 }, rowsPath: "value", rowKey: "GateId",
  proxyPath: "/api/odata", scripts: { csrfFetch: false },
  responseHeaderFields: [
    ["PoNumber", "PO Number"], ["PoItem", "PO Item"], ["GateId", "Gate ID"],
    ["ItemNo", "Item No"], ["Material", "Material"], ["MaterialDesc", "Material Description"],
    ["Quantity", "Quantity"], ["OpenQty", "Open Quantity"], ["Unit", "Unit"],
    ["Plant", "Plant"], ["StorageLocation", "Storage Location"], ["Batch", "Batch"],
  ].map(([key, label]) => ({ key, label, type: ["Quantity", "OpenQty"].includes(key) ? "number" : "string", showInTable: true, align: ["Quantity", "OpenQty"].includes(key) ? "right" : "left" })),
};

export type PoGroup = { poNumber: string; rows: Record<string, unknown>[]; gateCount: number };

export function poItemKey(row: Record<string, unknown>): string {
  return JSON.stringify([getPath(row, "GateId") ?? "", getPath(row, "ItemNo") ?? ""]);
}

export function groupPoItems(rows: Record<string, unknown>[]): PoGroup[] {
  const groups = new Map<string, Map<string, Record<string, unknown>>>();
  rows.forEach((row, index) => {
    const po = String(getPath(row, "PoNumber") ?? "");
    const items = groups.get(po) ?? new Map<string, Record<string, unknown>>();
    const complete = String(getPath(row, "GateId") ?? "").trim() && String(getPath(row, "ItemNo") ?? "").trim();
    // Incomplete identities must not collapse unrelated rows.
    items.set(complete ? poItemKey(row) : `incomplete:${index}`, row);
    groups.set(po, items);
  });
  return [...groups].map(([poNumber, items]) => {
    const groupRows = [...items.values()];
    const gates = new Set(groupRows.map((row) => String(getPath(row, "GateId") ?? "")).filter((id) => id.trim()));
    return { poNumber, rows: groupRows, gateCount: gates.size };
  }).sort((a, b) => a.poNumber.localeCompare(b.poNumber));
}

export function filterPoGroups(groups: PoGroup[], search: string): PoGroup[] {
  const query = search.trim().toLowerCase();
  return groups.filter((group) => group.poNumber.toLowerCase().includes(query));
}