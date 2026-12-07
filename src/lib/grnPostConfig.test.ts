import { describe, expect, it } from "vitest";
import type { SapApi } from "./sapApisStore";
import { refreshGrnPostConfig } from "./grnPostConfig";
import { fillSapPath } from "./sapTarget";

const current: SapApi = {
  name: "Post Mat Doc Against DMR", description: "Gate-ID post", method: "POST", auth: "Basic", status: "Active", tag: "Proxy", type: "action",
  autoSync: { enabled: false, frequencyMinutes: 5 },
  endpoint: "/sap/opu/odata4/sap/zsb_gate_entry_o4/srvd_a2x/sap/zsd_gate_entry/0001/GateHeader('{gate_id}')/com.sap.gateway.srvd_a2x.zsd_gate_entry.v0001.postGoodsReceipt",
  scripts: { csrfFetch: true }, requestHeaderFields: [{ key: "PostingDate", label: "Posting Date", type: "date" }, { key: "StorageLocations", label: "Storage Locations", type: "string" }, { key: "Serials", label: "Serials", type: "string" }],
};
describe("Gate-ID posting configuration", () => {
  it("fills the selected Gate ID, not a fixed example", () => {
    expect(fillSapPath(current.endpoint, { gate_id: "2007260011" })).toBe(current.endpoint.replace("{gate_id}", "2007260011"));
  });
  it("migrates saved PO-based settings while preserving connection settings", () => {
    const old = { ...current, endpoint: current.endpoint.replace("GateHeader('{gate_id}')", "GateHeader") + "ByPo", scripts: { csrfFetch: false, authUser: "TEST_USER" }, middleware: { url: "/api" } };
    const next = refreshGrnPostConfig(old, current);
    expect(next.endpoint).toBe(old.endpoint);
    expect(next.scripts).toEqual({ csrfFetch: true, authUser: "TEST_USER" });
    expect(next.middleware).toEqual({ url: "/api" });
    expect(refreshGrnPostConfig(next, current)).toBe(next);
  });
  it("removes saved PO fields from the revised three-field contract", () => {
    const old = { ...current, requestHeaderFields: [...(current.requestHeaderFields ?? []), { key: "PoNumber", label: "PO Number", type: "string" as const }, { key: "PoItem", label: "PO Item", type: "string" as const }] };
    const next = refreshGrnPostConfig(old, current);
    expect(next.requestHeaderFields?.map((f) => f.key)).toEqual(["PostingDate", "StorageLocations", "Serials"]);
  });
  it("leaves cancellation and other APIs untouched", () => {
    const cancel = { ...current, name: "Cancel Mat Doc Against DMR" };
    expect(refreshGrnPostConfig(cancel, current)).toBe(cancel);
  });
});
it("refreshes request metadata without overwriting custom service URLs or templates", () => {
  const saved = { ...current, endpoint: "/sap/custom/GateHeader('{gate_id}')/postGoodsReceipt", requestPayloadJson: '{"Custom":true}', requestPayloadSource: "configured" as const, middleware: { url: "/api" } };
  const revised = { ...current, requestHeaderFields: ["PostingDate", "DocumentDate", "DeliveryNote", "ReceivedBy", "StorageLocations", "UnloadingPoints", "Quantities"].map(key => ({ key, label: key, type: "string" as const })) };
  const next = refreshGrnPostConfig(saved, revised);
  expect(next.endpoint).toBe(saved.endpoint);
  expect(next.requestHeaderFields?.map(field => field.key)).toEqual(["PostingDate", "DocumentDate", "DeliveryNote", "ReceivedBy", "StorageLocations", "UnloadingPoints", "Quantities"]);
  expect(next.requestPayloadJson).toBe(saved.requestPayloadJson); expect(next.middleware).toEqual(saved.middleware);
});
