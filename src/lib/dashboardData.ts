import { getPath } from "./getPath";
import { isIsoDate } from "./formatDate";
import { receiptTypeLabel, type WorklistType } from "./receiptWorklist";
import { plantProperty, scopePlantValue } from "./userScope";
import type { SapApi } from "./sapApisStore";

export type DashboardSourceRow = Record<string, unknown>;
export type PostingState = "GRN posted" | "GRN pending" | "SES posted" | "SES pending" | "Cancelled" | "Needs review" | "Not applicable";
export interface DashboardRow {
  gateId: string; plant: string; type: WorklistType; receivedDate: string; vendor: string; vendorName: string;
  invoice: string; reference: string; vehicle: string; itemCount: number; remarks: string;
  sapStatus: string; approval: string; posting: PostingState; materialDocuments: string; sesNumbers: string;
  postingDates: string; review: string;
}
/** Presentation-only approval fields; the approval row remains the source of truth. */
export interface DashboardApproval { gate_id: string; status: string; current_level: number }
/** Approval workflow state, deliberately separate from the SAP Posting State. */
export function dashboardApprovalStatus(approval?: DashboardApproval) {
  if (!approval) return "Not submitted";
  if (approval.status === "Pending") return `Pending · Level ${approval.current_level}`;
  return approval.status || "Not submitted";
}
export interface DashboardFilters { types: string[]; from: string; to: string; search: string }
const text = (row: unknown, path: string) => String(getPath(row, path) ?? "").trim();
const meaningful = (value: string) => !!value && !/^0+$/.test(value);
const unique = (values: string[]) => [...new Set(values.filter(Boolean))].sort().join(", ");
export const dashboardCalendarDay = (value: string) => isIsoDate(value) ? value.slice(0, 10) : "";

/** Prefer configured key bindings; never invent identifiers from a receipt number. */
function field(row: DashboardSourceRow, api: SapApi | undefined, wanted: string, aliases: string[] = []) {
  const normalized = (value: string) => value.replace(/_/g, "").toLowerCase();
  const keys = [...new Set((api?.responseHeaderFields ?? []).filter(f => [wanted, ...aliases].some(key => normalized(key) === normalized(f.key))).map(f => f.key))];
  if (keys.length === 1) return text(row, keys[0]);
  const direct = text(row, wanted);
  if (direct) return direct;
  const values = [...new Set(aliases.map(key => text(row, key)).filter(Boolean))];
  return values.length === 1 ? values[0] : "";
}

export function dashboardGateId(row: DashboardSourceRow, api?: SapApi) { return text(row, api?.rowKey || "GateId"); }

/** Distinct document/year references; reversal rows never become active GRNs. */
export function dashboardDocumentEvidence(rows: DashboardSourceRow[]) {
  const groups = new Map<string, { id: string; year: string; cancellation: string; date: string }>();
  const reversed = new Set<string>();
  const warnings = new Set<string>();
  const ses: string[] = [];
  const dates: string[] = [];
  for (const row of rows) {
    const id = text(row, "MaterialDoc"), year = text(row, "MaterialDocYear");
    const cancel = text(row, "CancelRefDoc"), cancelYear = text(row, "CancelRefYear");
    const sheet = text(row, "ServiceEntrySheet"), date = dashboardCalendarDay(text(row, "PostingDate"));
    if (meaningful(sheet)) { ses.push(sheet); if (date) dates.push(date); }
    if (meaningful(cancel) !== meaningful(cancelYear)) warnings.add("Incomplete reversal reference");
    const cancellation = meaningful(cancel) && meaningful(cancelYear) ? JSON.stringify([cancel, cancelYear]) : "";
    if (cancellation) reversed.add(cancellation);
    if (!meaningful(id) && !meaningful(year)) continue;
    if (!meaningful(id) || !meaningful(year)) { warnings.add("Incomplete material document reference"); continue; }
    const key = JSON.stringify([id, year]);
    const previous = groups.get(key);
    if (previous && previous.cancellation !== cancellation) warnings.add("Conflicting reversal evidence");
    groups.set(key, { id, year, cancellation: previous?.cancellation || cancellation, date: previous?.date || date });
  }
  const active = [...groups].filter(([key, doc]) => !doc.cancellation && !reversed.has(key)).map(([, doc]) => doc);
  for (const doc of active) if (doc.date) dates.push(doc.date);
  return { active, hadGrn: groups.size > 0, sheets: [...new Set(ses)], materialDocuments: unique(active.map(doc => `${doc.id} / ${doc.year}`)), sesNumbers: unique(ses), postingDates: unique(dates), warnings: [...warnings] };
}

/** Join by exact Gate ID and retain one receipt row regardless of item count. */
export function buildDashboardRows(receipts: DashboardSourceRow[], documents: DashboardSourceRow[], types: Record<string, string>, api?: SapApi, approvals: DashboardApproval[] = []) {
  const docsByGate = new Map<string, DashboardSourceRow[]>();
  for (const doc of documents) { const id = text(doc, "GateId"); if (id) docsByGate.set(id, [...(docsByGate.get(id) ?? []), doc]); }
  const approvalByGate = new Map(approvals.map(approval => [String(approval.gate_id).trim(), approval]));
  const distinct = new Map<string, DashboardSourceRow>();
  const conflicting = new Set<string>();
  for (const receipt of receipts) {
    const id = dashboardGateId(receipt, api);
    if (!id) continue;
    const previous = distinct.get(id);
    if (previous && (field(previous, api, "GateStatus") !== field(receipt, api, "GateStatus") || scopePlantValue(previous, plantProperty(api)) !== scopePlantValue(receipt, plantProperty(api)))) conflicting.add(id);
    if (!previous) distinct.set(id, receipt);
  }
  const rows: DashboardRow[] = [...distinct].map(([gateId, row]) => {
    const type = receiptTypeLabel(types[gateId]);
    const sapStatus = field(row, api, "GateStatus").replace(/\s+/g, " ").toUpperCase();
    const evidence = dashboardDocumentEvidence(docsByGate.get(gateId) ?? []);
    const review = [...evidence.warnings];
    let posting: PostingState = "Needs review";
    if (sapStatus === "CANCELLED") {
      posting = "Cancelled";
      if (evidence.active.length) review.push("Cancelled receipt has an active material document");
    } else if (type === "DMR" && sapStatus === "GR POSTED") {
      posting = evidence.hadGrn && !evidence.active.length ? "Needs review" : "GRN posted";
      if (!evidence.active.length) review.push(evidence.hadGrn ? "Posted status conflicts with SAP reversal" : "Material document reference unavailable");
    } else if (type === "DSR" && sapStatus === "SES POSTED") {
      posting = "SES posted";
      if (!evidence.sheets.length) review.push("SES reference unavailable");
    } else if (sapStatus === "OPEN" && (type === "DMR" || type === "DSR")) {
      if (evidence.active.length || evidence.sheets.length) review.push("Open status conflicts with posting evidence");
      else posting = type === "DMR" ? "GRN pending" : "SES pending";
    } else if (type === "DER" && sapStatus === "OPEN") posting = "Not applicable";
    else review.push(type === "Unknown" ? "Receipt type is unclassified" : "Status requires review for this receipt type");
    if ((type === "DMR" && evidence.sheets.length) || (type === "DSR" && evidence.active.length)) review.push("Posting evidence belongs to another receipt process");
    if (conflicting.has(gateId)) { posting = "Needs review"; review.push("Conflicting receipt rows"); }
    const directPlant = scopePlantValue(row, plantProperty(api));
    const items = Object.values(row).filter(Array.isArray).flat().filter((value): value is DashboardSourceRow => !!value && typeof value === "object");
    const itemPlants = [...new Set(items.map(value => scopePlantValue(value, plantProperty(api))).filter(Boolean))];
    const reference = field(row, api, "ReferenceDoc", ["Reference", "PurchaseOrder", "PoNumber"]) || unique(items.map(item => text(item, "PoNumber") || text(item, "PurchaseOrder") || text(item, "po_number")));
    return { gateId, plant: directPlant || (itemPlants.length === 1 ? itemPlants[0] : ""), type,
      receivedDate: field(row, api, "ReceivedDate"), vendor: field(row, api, "Vendor", ["VendorCode"]), vendorName: field(row, api, "VendorName"),
      invoice: field(row, api, "InvoiceNo", ["InvoiceNumber"]), reference, vehicle: field(row, api, "VehicleNo", ["VehicleNumber", "Vehicle"]),
      itemCount: items.length, remarks: field(row, api, "Remarks", ["Remark"]), approval: dashboardApprovalStatus(approvalByGate.get(gateId)),
      sapStatus, posting, materialDocuments: evidence.materialDocuments,
      sesNumbers: evidence.sesNumbers, postingDates: evidence.postingDates, review: unique(review) };
  });
  return { rows, unmatched: documents.filter(doc => !distinct.has(text(doc, "GateId"))) };
}

export function filterDashboardRows(rows: DashboardRow[], filters: DashboardFilters) {
  const search = filters.search.trim().toLowerCase();
  return rows.filter(row => {
    const date = dashboardCalendarDay(row.receivedDate);
    return (!filters.types.length || filters.types.includes(row.type)) &&
      (!filters.from || (!!date && date >= filters.from)) && (!filters.to || (!!date && date <= filters.to)) &&
      (!search || Object.values(row).some(value => String(value ?? "").toLowerCase().includes(search)));
  });
}

/** All selected types means the same as no type filter; unmatched documents have no receipt date/type. */
export function filterDashboardUnmatched(rows: DashboardSourceRow[], filters: DashboardFilters) {
  if (filters.from || filters.to || (filters.types.length && !["DMR", "DSR", "DER", "Unknown"].every(type => filters.types.includes(type)))) return [];
  const search = filters.search.trim().toLowerCase();
  return rows.filter(row => !search || Object.values(row).some(value => String(value ?? "").toLowerCase().includes(search)));
}

export function aggregateDashboard(rows: DashboardRow[]) {
  const count = (predicate: (row: DashboardRow) => boolean) => rows.filter(predicate).length;
  const types = { DMR: count(row => row.type === "DMR"), DSR: count(row => row.type === "DSR"), DER: count(row => row.type === "DER"), Unknown: count(row => row.type === "Unknown") };
  const grnPosted = count(row => row.posting === "GRN posted"), grnPending = count(row => row.posting === "GRN pending");
  const sesPosted = count(row => row.posting === "SES posted"), sesPending = count(row => row.posting === "SES pending");
  const byPlant = new Map<string, { plant: string; DMR: number; DSR: number; DER: number; Unknown: number }>();
  const byDate = new Map<string, { date: string; DMR: number; DSR: number; DER: number; Unknown: number }>();
  for (const row of rows) {
    const plant = row.plant || "Unspecified";
    const group = byPlant.get(plant) ?? { plant, DMR: 0, DSR: 0, DER: 0, Unknown: 0 }; group[row.type]++; byPlant.set(plant, group);
    const date = dashboardCalendarDay(row.receivedDate);
    if (date) { const day = byDate.get(date) ?? { date, DMR: 0, DSR: 0, DER: 0, Unknown: 0 }; day[row.type]++; byDate.set(date, day); }
  }
  return { total: rows.length, ...types, grnPosted, grnPending, sesPosted, sesPending, cancelled: count(row => row.posting === "Cancelled"),
    review: count(row => !!row.review || row.posting === "Needs review"),
    plants: [...byPlant.values()].sort((a, b) => a.plant.localeCompare(b.plant)), dates: [...byDate.values()].sort((a, b) => a.date.localeCompare(b.date)),
    posting: [ { process: "DMR · GRN", posted: grnPosted, pending: grnPending, cancelled: count(row => row.type === "DMR" && row.posting === "Cancelled") },
      { process: "DSR · SES", posted: sesPosted, pending: sesPending, cancelled: count(row => row.type === "DSR" && row.posting === "Cancelled") } ] };
}

export const DASHBOARD_COLUMNS: Array<{ key: keyof DashboardRow; label: string }> = [
  { key: "gateId", label: "Receipt / Gate ID" }, { key: "plant", label: "Plant" }, { key: "type", label: "Type" },
  { key: "receivedDate", label: "Received Date" }, { key: "vendor", label: "Vendor Code" }, { key: "vendorName", label: "Vendor Name" },
  { key: "invoice", label: "Invoice Number" }, { key: "reference", label: "PO / Reference" }, { key: "vehicle", label: "Vehicle Number" },
  { key: "itemCount", label: "Line Items" }, { key: "sapStatus", label: "SAP Status" }, { key: "approval", label: "Approval Status" },
  { key: "posting", label: "Posting State" },
  { key: "materialDocuments", label: "Material Document / Year" }, { key: "sesNumbers", label: "SES Number" },
  { key: "postingDates", label: "Posting Date" }, { key: "remarks", label: "Remarks" }, { key: "review", label: "Review Note" },
];