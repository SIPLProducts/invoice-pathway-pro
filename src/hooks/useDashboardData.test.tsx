import { act, cleanup, renderHook, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { SapApi } from "@/lib/sapApisStore";
import { setUserScope } from "@/lib/userScope";
import { useDashboardData } from "./useDashboardData";

const mocks = vi.hoisted(() => ({ read: vi.fn(), types: vi.fn(), approvals: vi.fn(), changed: () => {} }));
const receiptApi = { name: "Get DMR List", endpoint: "/sap/example/GateHeader", method: "GET", status: "Active", rowKey: "GateId" } as SapApi;
const documentApi = { name: "Get All Material Documents", endpoint: "/sap/documents/Rows", method: "GET", status: "Active" } as SapApi;
vi.mock("./useGateApis", () => ({ useGateApis: () => ({ selectedApi: receiptApi }) }));
vi.mock("@/lib/sapApisStore", () => ({ useSapApis: () => [documentApi] }));
vi.mock("@/lib/sapConfiguredRead", () => ({ readSapConfigured: mocks.read }));
vi.mock("@/lib/sapConnection", () => ({ useSapConnection: () => ({ middlewareUrl: "https://middleware.test", updatedAt: "1" }) }));
vi.mock("@/lib/receiptHistory", () => ({ loadReceiptTypes: mocks.types }));
vi.mock("@/lib/receiptApprovals", () => ({ loadApprovals: mocks.approvals }));
vi.mock("@/lib/receiptUpdates", () => ({ useReceiptUpdates: (changed: () => void) => { mocks.changed = changed; } }));
const scope = (code: string) => ({ userId: "tester", plant: { id: code, code, name: code }, role: { id: "writer", name: "Writer", is_master: false }, ready: true });
const receipt = { GateId: "2007260107", Plant: "2007", GateStatus: "GR POSTED" };
const document = { GateId: "2007260107", MaterialDoc: "5000001882", MaterialDocYear: "2026" };
beforeEach(() => {
  vi.clearAllMocks(); setUserScope(scope("2007"));
  mocks.types.mockResolvedValue({ "2007260107": "DMR", "2008260008": "DSR" });
  mocks.approvals.mockResolvedValue([{ gate_id: "2007260107", status: "Approved", current_level: 1 }, { gate_id: "2008260008", status: "Pending", current_level: 2 }]);
  mocks.read.mockImplementation(async (api: SapApi) => api.name === receiptApi.name ? [receipt, { GateId: "2008260008", Plant: "2008", GateStatus: "SES POSTED" }] : [document, { GateId: "2008260008", ServiceEntrySheet: "176" }]);
});
afterEach(() => { cleanup(); setUserScope(null); });

describe("live dashboard snapshot", () => {
  it("combines receipts and SAP documents for both checked plants", async () => {
    const first = scope("2007");
    setUserScope({ ...first, plants: [first.plant, scope("2008").plant] });
    const { result } = renderHook(useDashboardData);
    await waitFor(() => expect(result.current.loading).toBe(false));
    expect(result.current.rows.map(row => row.gateId)).toEqual(["2007260107", "2008260008"]);
    expect(result.current.rows.map(row => row.posting)).toEqual(["GRN posted", "SES posted"]);
  });
  it("does not read either source when all navbar plants are unchecked", async () => {
    setUserScope({ ...scope("2007"), plants: [] });
    const { result } = renderHook(useDashboardData);
    await waitFor(() => expect(result.current.loading).toBe(false));
    expect(mocks.read).not.toHaveBeenCalled();
    expect(result.current.rows).toEqual([]);
  });
  it("loads both configured sources and matches plant scope, including Gate-prefix material documents", async () => {
    const { result } = renderHook(useDashboardData);
    await waitFor(() => expect(result.current.loading).toBe(false));
    expect(mocks.read).toHaveBeenCalledWith(receiptApi, receiptApi.endpoint, expect.any(AbortSignal));
    expect(mocks.read).toHaveBeenCalledWith(documentApi, documentApi.endpoint, expect.any(AbortSignal));
    expect(result.current.rows).toHaveLength(1);
    expect(result.current.rows[0]).toMatchObject({ gateId: "2007260107", materialDocuments: "5000001882 / 2026", posting: "GRN posted" });
  });
  it("preserves multiple SES references with normalized SAP property names", async () => {
    mocks.read.mockImplementation(async (api: SapApi) => api.name === receiptApi.name ? [receipt] : [{ GateId: receipt.GateId, serviceEntrySheet: "176" }, { GateId: receipt.GateId, serviceEntrySheet: "177" }]);
    const { result } = renderHook(useDashboardData);
    await waitFor(() => expect(result.current.loading).toBe(false));
    expect(result.current.rows[0].sesNumbers).toBe("176, 177");
  });
  it("clears the old plant immediately and reads back only the new plant", async () => {
    const { result } = renderHook(useDashboardData);
    await waitFor(() => expect(result.current.loading).toBe(false));
    await act(async () => setUserScope(scope("2008")));
    await waitFor(() => expect(result.current.rows[0]?.gateId).toBe("2008260008"));
    expect(result.current.rows[0].sesNumbers).toBe("176");
    expect(result.current.rows.some(row => row.plant === "2007")).toBe(false);
  });
  it("never publishes partial results while a source is still loading", async () => {
    let finish: (rows: unknown[]) => void = () => {};
    mocks.read.mockImplementation((api: SapApi) => api.name === receiptApi.name ? Promise.resolve([receipt]) : new Promise(resolve => { finish = resolve; }));
    const { result } = renderHook(useDashboardData);
    expect(result.current.rows).toEqual([]);
    await act(async () => finish([document]));
    expect(result.current.rows).toHaveLength(1);
  });
  it("source failures show unavailable data rather than false zero totals and Retry recovers", async () => {
    mocks.read.mockRejectedValueOnce(new Error("SAP unavailable"));
    const { result } = renderHook(useDashboardData);
    await waitFor(() => expect(result.current.loading).toBe(false));
    expect(result.current.rows).toEqual([]);
    expect(result.current.updated).toBeNull();
    expect(result.current.errors).toContain("All DMR: SAP unavailable");
    await act(async () => result.current.refresh());
    expect(result.current.errors).toEqual([]);
    expect(result.current.rows).toHaveLength(1);
  });
  it("classification failure cannot silently convert all receipts to DMR", async () => {
    mocks.types.mockRejectedValue(new Error("Metadata unavailable"));
    const { result } = renderHook(useDashboardData);
    await waitFor(() => expect(result.current.loading).toBe(false));
    expect(result.current.errors).toContain("Receipt types: Metadata unavailable");
    expect(result.current.rows).toEqual([]);
  });
  it("shows each receipt's own approval level separately from its SAP posting state", async () => {
    const { result } = renderHook(useDashboardData);
    await waitFor(() => expect(result.current.loading).toBe(false));
    expect(result.current.rows[0]).toMatchObject({ approval: "Approved", posting: "GRN posted" });
    expect(result.current.rows.some(row => row.approval === "Pending · Level 2")).toBe(false);
    await act(async () => setUserScope({ ...scope("2007"), plants: [scope("2007").plant, scope("2008").plant] }));
    await waitFor(() => expect(result.current.rows).toHaveLength(2));
    expect(result.current.rows.map(row => row.approval)).toEqual(["Approved", "Pending · Level 2"]);
  });
  it("approval read failure is reported instead of inventing Not submitted statuses", async () => {
    mocks.approvals.mockRejectedValue(new Error("Approvals unavailable"));
    const { result } = renderHook(useDashboardData);
    await waitFor(() => expect(result.current.loading).toBe(false));
    expect(result.current.errors).toContain("Approval status: Approvals unavailable");
    expect(result.current.rows).toEqual([]);
  });
  it("receipt-change notifications refresh both sources", async () => {
    const { result } = renderHook(useDashboardData);
    await waitFor(() => expect(result.current.loading).toBe(false));
    await act(async () => mocks.changed());
    expect(mocks.read).toHaveBeenCalledTimes(4);
    expect(mocks.types).toHaveBeenCalledTimes(2);
  });
  it("aborts old requests and ignores late completion after refresh", async () => {
    let finish: (rows: unknown[]) => void = () => {};
    mocks.read.mockReturnValueOnce(new Promise(resolve => { finish = resolve; }));
    const { result } = renderHook(useDashboardData);
    const oldSignal = mocks.read.mock.calls[0][2] as AbortSignal;
    await act(async () => result.current.refresh());
    await act(async () => finish([{ ...receipt, GateId: "OLD" }]));
    expect(oldSignal.aborted).toBe(true);
    expect(result.current.rows.map(row => row.gateId)).toEqual(["2007260107"]);
  });
  it("does not read operational data without a ready Plant and Role", async () => {
    setUserScope({ ...scope("2007"), role: null });
    const { result } = renderHook(useDashboardData);
    await waitFor(() => expect(result.current.loading).toBe(false));
    expect(mocks.read).not.toHaveBeenCalled();
    expect(result.current.errors).toContain("Select an assigned Plant and Role to load the dashboard.");
  });
});