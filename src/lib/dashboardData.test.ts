import { describe, expect, it } from "vitest";
import { aggregateDashboard, buildDashboardRows, dashboardCalendarDay, dashboardDocumentEvidence, filterDashboardRows, filterDashboardUnmatched } from "./dashboardData";
import { dashboardExportRows } from "./dashboardExport";
import type { SapApi } from "./sapApisStore";

const receipt = (GateId: string, GateStatus = "OPEN") => ({ GateId, GateStatus, Plant: "2007", ReceivedDate: "2026-12-14", Vendor: "V001", InvoiceNo: "INV-001" });
const doc = (GateId: string, MaterialDoc = "5000001882", MaterialDocItem = "1") => ({ GateId, MaterialDoc, MaterialDocYear: "2026", MaterialDocItem, PostingDate: "2026-12-14" });

describe("live dashboard counting rules", () => {
  it("counts distinct DMR, DSR and DER receipts instead of API item rows", () => {
    const { rows } = buildDashboardRows([receipt("D1"), receipt("D1"), receipt("S1"), receipt("E1")], [], { D1: "DMR", S1: "DSR", E1: "DER" });
    expect(aggregateDashboard(rows)).toMatchObject({ total: 3, DMR: 1, DSR: 1, DER: 1, Unknown: 0 });
  });
  it("DMR GR POSTED counts one GRN despite repeated material-document items", () => {
    const { rows } = buildDashboardRows([receipt("D1", "GR POSTED")], [doc("D1"), doc("D1", "5000001882", "2"), doc("D1")], { D1: "DMR" });
    expect(aggregateDashboard(rows)).toMatchObject({ grnPosted: 1, grnPending: 0 });
    expect(rows[0].materialDocuments).toBe("5000001882 / 2026");
  });
  it("DSR SES POSTED counts a service sheet even with no MaterialDoc", () => {
    const { rows } = buildDashboardRows([receipt("S1", "SES POSTED")], [{ GateId: "S1", MaterialDoc: "", ServiceEntrySheet: "176" }, { GateId: "S1", ServiceEntrySheet: "176" }], { S1: "DSR" });
    expect(aggregateDashboard(rows)).toMatchObject({ sesPosted: 1, sesPending: 0, grnPosted: 0 });
    expect(rows[0].sesNumbers).toBe("176");
  });
  it("OPEN DMR means GRN pending and OPEN DSR means SES pending, not approval counts", () => {
    const { rows } = buildDashboardRows([receipt("D1"), receipt("S1"), receipt("E1")], [], { D1: "DMR", S1: "DSR", E1: "DER" });
    expect(aggregateDashboard(rows)).toMatchObject({ grnPending: 1, sesPending: 1, grnPosted: 0, sesPosted: 0 });
    expect(rows.find(row => row.type === "DER")?.posting).toBe("Not applicable");
  });
  it("cancelled DMR and DSR are separate and never count as pending or posted", () => {
    const { rows } = buildDashboardRows([receipt("D1", "CANCELLED"), receipt("S1", "CANCELLED")], [], { D1: "DMR", S1: "DSR" });
    expect(aggregateDashboard(rows)).toMatchObject({ cancelled: 2, grnPending: 0, sesPending: 0, grnPosted: 0, sesPosted: 0 });
  });
  it("unknown receipt types are not guessed from EntryType or Gate ID", () => {
    const { rows } = buildDashboardRows([{ ...receipt("2007260107"), EntryType: "IN" }], [], {});
    expect(aggregateDashboard(rows)).toMatchObject({ Unknown: 1, DMR: 0, DSR: 0, grnPending: 0, review: 1 });
  });
  it("wrong-type SAP posting statuses are flagged rather than counted in another process", () => {
    const { rows } = buildDashboardRows([receipt("D1", "SES POSTED"), receipt("S1", "GR POSTED")], [], { D1: "DMR", S1: "DSR" });
    expect(aggregateDashboard(rows)).toMatchObject({ grnPosted: 0, sesPosted: 0, review: 2 });
  });
  it("unknown statuses cannot be treated as OPEN pending", () => {
    const { rows } = buildDashboardRows([receipt("D1", "BLOCKED")], [], { D1: "DMR" });
    expect(aggregateDashboard(rows)).toMatchObject({ grnPending: 0, review: 1 });
  });
  it("reversals exclude original and reversal references but preserve a new active GRN", () => {
    const documents = [doc("D1", "5000001882"), { ...doc("D1", "5000001883"), CancelRefDoc: "5000001882", CancelRefYear: "2026" }, doc("D1", "5000001884")];
    const { rows } = buildDashboardRows([receipt("D1", "GR POSTED")], documents, { D1: "DMR" });
    expect(rows[0].materialDocuments).toBe("5000001884 / 2026");
    expect(aggregateDashboard(rows).grnPosted).toBe(1);
  });
  it("a reversed GRN with stale posted status is not counted as active or pending", () => {
    const { rows } = buildDashboardRows([receipt("D1", "GR POSTED")], [doc("D1"), { ...doc("D1", "5000001883"), CancelRefDoc: "5000001882", CancelRefYear: "2026" }], { D1: "DMR" });
    expect(aggregateDashboard(rows)).toMatchObject({ grnPosted: 0, grnPending: 0, review: 1 });
  });
  it("an OPEN receipt with active posting evidence is review-only, not pending", () => {
    const { rows } = buildDashboardRows([receipt("D1")], [doc("D1")], { D1: "DMR" });
    expect(rows[0].posting).toBe("Needs review");
    expect(aggregateDashboard(rows).grnPending).toBe(0);
  });
  it("a posted SAP status with missing references remains posted with a review indicator", () => {
    const { rows } = buildDashboardRows([receipt("D1", "GR POSTED")], [], { D1: "DMR" });
    expect(aggregateDashboard(rows)).toMatchObject({ grnPosted: 1, review: 1 });
  });
  it("matches exact trimmed Gate IDs without merging leading-zero identifiers", () => {
    const { rows, unmatched } = buildDashboardRows([receipt("0006", "GR POSTED")], [doc("6"), doc(" 0006 ", "5000001884")], { "0006": "DMR" });
    expect(rows[0].materialDocuments).toBe("5000001884 / 2026");
    expect(unmatched.map(row => row.GateId)).toEqual(["6"]);
  });
  it("retains separate document years and multiple distinct references on one receipt", () => {
    const evidence = dashboardDocumentEvidence([doc("D1"), { ...doc("D1"), MaterialDocYear: "2025" }]);
    expect(evidence.active).toHaveLength(2);
    expect(evidence.materialDocuments).toBe("5000001882 / 2025, 5000001882 / 2026");
  });
  it("flags incomplete and contradictory cancellation links", () => {
    const evidence = dashboardDocumentEvidence([doc("D1"), { ...doc("D1"), CancelRefDoc: "5000001700", CancelRefYear: "2026" }, { ...doc("D1", "5000001701"), CancelRefDoc: "5000001600" }]);
    expect(evidence.warnings).toEqual(expect.arrayContaining(["Conflicting reversal evidence", "Incomplete reversal reference"]));
  });
  it("conflicting duplicated receipt statuses never choose the first row as a valid posting", () => {
    const { rows } = buildDashboardRows([receipt("D1"), receipt("D1", "GR POSTED")], [doc("D1")], { D1: "DMR" });
    expect(aggregateDashboard(rows)).toMatchObject({ total: 1, grnPosted: 0, grnPending: 0, review: 1 });
  });
  it("adds reference, vehicle, line-item count, remarks and approval without changing posting rules", () => {
    const source = { GateId: "D1", Plant: "2007", GateStatus: "OPEN", VehicleNo: "TS09AB1234", Remarks: "Urgent unloading", ReferenceDoc: "", Items: [{ PoNumber: "4100008931", Plant: "2007" }, { PoNumber: "4100008932", Plant: "2007" }] };
    const { rows } = buildDashboardRows([source], [], { D1: "DMR" }, undefined, [{ gate_id: "D1", status: "Pending", current_level: 2 }]);
    expect(rows[0]).toMatchObject({ reference: "4100008931, 4100008932", vehicle: "TS09AB1234", itemCount: 2, remarks: "Urgent unloading", approval: "Pending · Level 2", posting: "GRN pending" });
  });
  it("keeps header reference and reports unsubmitted, approved and rejected approvals honestly", () => {
    const source = { GateId: "D1", Plant: "2007", GateStatus: "OPEN", ReferenceDoc: "OBD-9" };
    expect(buildDashboardRows([source], [], { D1: "DMR" }).rows[0]).toMatchObject({ reference: "OBD-9", approval: "Not submitted", itemCount: 0 });
    expect(buildDashboardRows([source], [], { D1: "DMR" }, undefined, [{ gate_id: "D1", status: "Approved", current_level: 1 }]).rows[0].approval).toBe("Approved");
    expect(buildDashboardRows([source], [], { D1: "DMR" }, undefined, [{ gate_id: "D1", status: "Rejected", current_level: 1 }]).rows[0].approval).toBe("Rejected");
  });
  it("does not borrow another receipt's approval status", () => {
    const { rows } = buildDashboardRows([receipt("D1"), receipt("D2")], [], { D1: "DMR", D2: "DMR" }, undefined, [{ gate_id: "D2", status: "Approved", current_level: 1 }]);
    expect(rows.map(row => row.approval)).toEqual(["Not submitted", "Approved"]);
  });
  it("resolves configured identifiers and unique normalized header aliases without mutating SAP rows", () => {
    const source = { receipt_id: "D1", plant_code: "2007", gate_status: "GR POSTED", received_date: "2026-12-14", vendor_code: "V1", invoice_number: "INV-1" };
    const api = { rowKey: "receipt_id", responseHeaderFields: [{ key: "gate_status" }, { key: "received_date" }, { key: "vendor_code" }, { key: "invoice_number" }] } as SapApi;
    const { rows } = buildDashboardRows([source], [], { D1: "DMR" }, api);
    expect(rows[0]).toMatchObject({ gateId: "D1", plant: "2007", vendor: "V1", invoice: "INV-1", posting: "GRN posted" });
    expect(source.gate_status).toBe("GR POSTED");
  });
  it("uses the configured plant key for charts as well as workspace scoping", () => {
    const api = { rowKey: "GateId", responseHeaderFields: [{ key: "Werks", label: "Plant" }] } as SapApi;
    const { rows } = buildDashboardRows([{ GateId: "D1", Werks: "2007", GateStatus: "OPEN" }], [], { D1: "DMR" }, api);
    expect(aggregateDashboard(rows).plants).toEqual([{ plant: "2007", DMR: 1, DSR: 0, DER: 0, Unknown: 0 }]);
  });
});

describe("dashboard filters, grouping and full export", () => {
  const { rows } = buildDashboardRows([receipt("D1"), { ...receipt("S1"), ReceivedDate: "2026-12-13" }, { ...receipt("E1"), ReceivedDate: "" }], [], { D1: "DMR", S1: "DSR", E1: "DER" });
  it("combines OR type selection with inclusive date boundaries and search", () => {
    expect(filterDashboardRows(rows, { types: ["DMR", "DSR"], from: "2026-12-13", to: "2026-12-14", search: "V001" }).map(row => row.gateId)).toEqual(["D1", "S1"]);
    expect(filterDashboardRows(rows, { types: ["DMR"], from: "2026-12-14", to: "2026-12-14", search: "D1" }).map(row => row.gateId)).toEqual(["D1"]);
  });
  it("includes missing dates unfiltered but excludes them from date-filtered results", () => {
    expect(filterDashboardRows(rows, { types: [], from: "", to: "", search: "" })).toHaveLength(3);
    expect(filterDashboardRows(rows, { types: [], from: "2026-12-13", to: "", search: "" })).toHaveLength(2);
    expect(dashboardCalendarDay("2026-02-30")).toBe("");
  });
  it("keeps local calendar dates without timezone conversion in the trend", () => {
    expect(dashboardCalendarDay("2026-12-14T00:30:00+05:30")).toBe("2026-12-14");
    expect(aggregateDashboard(rows).dates).toEqual([{ date: "2026-12-13", DMR: 0, DSR: 1, DER: 0, Unknown: 0 }, { date: "2026-12-14", DMR: 1, DSR: 0, DER: 0, Unknown: 0 }]);
  });
  it("plant chart uses distinct receipts grouped by their actual plant", () => {
    expect(aggregateDashboard(rows).plants).toEqual([{ plant: "2007", DMR: 1, DSR: 1, DER: 1, Unknown: 0 }]);
  });
  it("exports every matching receipt beyond the first table page", () => {
    const many = Array.from({ length: 45 }, (_, index) => ({ ...rows[0], gateId: `D${index}`, invoice: `INV-${index}` }));
    const filtered = filterDashboardRows(many, { types: ["DMR"], from: "", to: "", search: "INV" });
    const exported = dashboardExportRows(filtered);
    expect(exported).toHaveLength(45);
    expect(exported[44]).toMatchObject({ "Receipt / Gate ID": "D44", "Invoice Number": "INV-44", "Received Date": "14-12-2026" });
  });
  it("Select all and cleared type filters both retain unmatched documents, without inventing types or received dates", () => {
    const docs = [{ GateId: "2007260999", ServiceEntrySheet: "176" }];
    expect(filterDashboardUnmatched(docs, { types: ["DMR", "DSR", "DER", "Unknown"], from: "", to: "", search: "176" })).toEqual(docs);
    expect(filterDashboardUnmatched(docs, { types: [], from: "", to: "", search: "" })).toEqual(docs);
    expect(filterDashboardUnmatched(docs, { types: ["DSR"], from: "", to: "", search: "" })).toEqual([]);
    expect(filterDashboardUnmatched(docs, { types: [], from: "2026-12-14", to: "", search: "" })).toEqual([]);
  });
  it("searches numeric line-item counts and exports the new columns", () => {
    const sources = [
      { GateId: "AA", Plant: "X", GateStatus: "OPEN", VehicleNo: "VAA", Items: [{ Material: "M1" }, { Material: "M2" }] },
      { GateId: "AB", Plant: "X", GateStatus: "OPEN", Items: [{ Material: "M1" }] },
    ];
    const { rows } = buildDashboardRows(sources, [], { AA: "DMR", AB: "DMR" });
    expect(filterDashboardRows(rows, { types: [], from: "", to: "", search: "2" }).map(row => row.gateId)).toEqual(["AA"]);
    const exported = dashboardExportRows(rows);
    expect(exported[0]).toMatchObject({ "Line Items": 2, "Vehicle Number": "VAA", "Approval Status": "Not submitted" });
    expect(Object.keys(exported[0])).toContain("Review Note");
  });
});