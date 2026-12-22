import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import DMRUpdate from "@/pages/DMRUpdate";
import DMRDetail from "@/pages/DMRDetail";
import type { FieldDef, SapApi } from "@/lib/sapApisStore";

const mocks = vi.hoisted(() => ({ rows: [] as Record<string, unknown>[], submit: vi.fn(), refresh: vi.fn(), loading: false, error: null as { message: string } | null }));
const field = (key: string, type: FieldDef["type"] = "string"): FieldDef => ({ key, label: key, type });
const headerFields = [field("Remarks"), field("EntryType"), field("Plant"), field("gate_id"), field("invoice_no"), field("mode_of_transport"), field("sgst", "number"), field("vehicle_report_date", "date"), field("vehicle_report_time", "time")];
const createApi = { name: "Create DMR ", method: "POST", status: "Active", endpoint: "/configured/GateHeader", requestHeaderFields: headerFields } as SapApi;
const readApi = { name: "Get DMR List", rowKey: "gate_id", childKey: "_Item", proxyPath: "/api/gate/headers", responseHeaderFields: [field("gate_id")], responseItemFields: [field("Material")] } as SapApi;
const updateApi = { endpoint: "/sap/service/GateHeader('{gate_id}')", method: "PATCH", name: "Update DMR Based on Gate ID", keyField: "gate_id", updateEndpoint: "/api/gate/headers/{gate_id}", requestHeaderFields: headerFields } as SapApi;

vi.mock('@/integrations/supabase/client', () => {
  const chain: Record<string, unknown> = {};
  for (const method of ['select', 'order', 'eq', 'neq', 'upsert', 'delete', 'on', 'subscribe']) chain[method] = () => chain;
  chain.then = (resolve: (value: unknown) => unknown) => Promise.resolve({ data: [], error: null }).then(resolve);
  return { supabase: { from: () => chain, channel: () => chain, removeChannel: vi.fn(), functions: { invoke: vi.fn().mockResolvedValue({ data: null, error: null }) } } };
});
vi.mock("@/hooks/useSapPoLookup", () => ({ useSapPoLookup: () => ({ lines: [], loading: false, ready: false, error: null, notFound: false, reset: vi.fn(), lookup: vi.fn() }) }));
vi.mock("@/hooks/useGateApis", () => ({ useGateApis: () => ({ apis: [createApi, readApi, updateApi], selectedApi: readApi, updateApi, itemUpdateApi: { endpoint: "/sap/service/$batch", method: "POST", batchItemEndpoint: "GateItem(GateId='{gate_id}',ItemNo='{item_no}')", updateEndpoint: "/api/gate/batch" } }) }));
vi.mock("@/hooks/useSapProxy", async () => {
  const { useState } = await import("react");
  return { useSapProxy: () => {
    const [, setTick] = useState(0);
    return { rows: mocks.rows, loading: mocks.loading, error: mocks.error, proxyConfigured: true, refresh: () => { mocks.refresh(); setTick((value) => value + 1); } };
  } };
});
vi.mock("@/hooks/useSapUpdate", async (original) => ({ ...await original<typeof import("@/hooks/useSapUpdate")>(), useSapUpdate: () => ({ submit: mocks.submit, loading: false, proxyConfigured: true, updateConfigured: true }) }));
vi.mock("@/hooks/useSapItemsBatch", () => ({ useSapItemsBatch: () => ({ submit: (body: {header: Record<string, unknown>}) => mocks.submit(null, body.header), loading: false, proxyConfigured: true }) }));
vi.mock("@/lib/alerts", () => ({ alertSuccess: vi.fn(), alertError: vi.fn() }));
vi.mock("@/lib/receiptHistory", () => ({ recordReceiptEvent: vi.fn().mockResolvedValue(true) }));
vi.mock("@/components/EditableItemsTable", () => ({ EditableItemsTable: ({ items }: { items: Record<string, unknown>[] }) => <div>{items.map((item, index) => <span key={index}>{String(item.Material)}</span>)}</div> }));
vi.mock("@/components/DmrAttachmentsDialog", () => ({ DmrAttachmentsDialog: ({ gateId, onClose }: { gateId: string; onClose: () => void }) => <div role="dialog" aria-label={`Invoice attachments — ${gateId}`}><button onClick={onClose}>Close attachments</button></div> }));

function mount(path = "/dmr/update") {
  return render(<MemoryRouter initialEntries={[path]}><Routes>
    <Route path="/dmr/update" element={<DMRUpdate />} /><Route path="/dmr/:id" element={<DMRDetail />} />
  </Routes></MemoryRouter>);
}
async function fetchDmr() {
  fireEvent.change(screen.getByLabelText("DR ID"), { target: { value: "1000260001" } });
  fireEvent.click(screen.getByRole("button", { name: "Fetch" }));
  await screen.findByRole("textbox", { name: "DC/Invoice Number" });
}

beforeEach(() => {
  mocks.loading = false; mocks.error = null;
  mocks.rows = [{ GateId: "1000260001", Plant: "1000", GateStatus: "OPEN", Remarks: "Original note", EntryType: "OUT", InvoiceNo: "INV-007", TransportType: "ROAD", SgstAmount: 0, VehicleReportDate: "2026-12-07", VehicleReportTime: "10:31:47", _Item: [{ Material: "M1" }] }];
  mocks.submit.mockImplementation(async (_row: unknown, body: Record<string, unknown>) => {
    mocks.rows = [{ ...mocks.rows[0], ...body }];
    return { ok: true };
  });
  Element.prototype.scrollIntoView = vi.fn();
});
afterEach(() => { cleanup(); vi.clearAllMocks(); });

describe("saved DMR Change and Display", () => {
  it.each(["/dmr/update", "/dmr/1000260001"])("opens the exact loaded receipt's attachments on %s without SAP writes", async (path) => {
    mount(path);
    if (path === "/dmr/update") await fetchDmr();
    const action = screen.getByRole("button", { name: "Invoice attachments for 1000260001" });
    expect(action).toHaveTextContent("");
    fireEvent.click(action);
    const dialog = screen.getByRole("dialog", { name: "Invoice attachments — 1000260001" });
    fireEvent.click(within(dialog).getByRole("button", { name: "Close attachments" }));
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(screen.getByRole("textbox", { name: "DC/Invoice Number" })).toHaveValue("INV-007");
    expect(mocks.submit).not.toHaveBeenCalled();
  });
  it.each(["/dmr/update", "/dmr/1000260001"])("shows the saved Total Amount read-only on %s without writes", async (path) => {
    mocks.rows[0] = { ...mocks.rows[0], TotalInvoiceValue: "48022.03", TotalAmount: "56666.00" };
    mount(path);
    if (path === "/dmr/update") await fetchDmr();
    expect(screen.getByRole("textbox", { name: "Total Amount" })).toHaveValue("56666.00");
    expect(screen.getByRole("textbox", { name: "Total Amount" })).toHaveAttribute("readonly");
    expect(screen.getByRole("textbox", { name: "Total Invoice Value" })).toHaveValue("48022.03");
    expect(screen.getAllByRole("textbox", { name: "DR ID" }).some(input => input.getAttribute("readonly") !== null)).toBe(true);
    expect(screen.queryByLabelText("Gate No")).not.toBeInTheDocument();
    expect(mocks.submit).not.toHaveBeenCalled();
  });
  it("saves Remarks through a GateHeader API with separate proxy update address and older saved fields", async () => {
    const previousFields = updateApi.requestHeaderFields;
    const previousEndpoint = updateApi.endpoint;
    updateApi.endpoint = "/sap/service/GateHeader('{gate_id}')";
    updateApi.requestHeaderFields = headerFields.filter(field => field.key !== "Remarks");
    try {
      mount(); await fetchDmr();
      fireEvent.click(screen.getByRole("button", { name: "Edit & Update in SAP" }));
      fireEvent.change(screen.getByRole("textbox", { name: "Remarks" }), { target: { value: "Updated old configuration" } });
      fireEvent.click(screen.getByRole("button", { name: "Save to SAP" }));
      await waitFor(() => expect(mocks.submit).toHaveBeenCalledTimes(1));
      expect(mocks.submit.mock.calls[0][1]).toEqual({ Remarks: "Updated old configuration" });
      expect(mocks.rows[0].EntryType).toBe("OUT");
    } finally {
      updateApi.requestHeaderFields = previousFields;
      updateApi.endpoint = previousEndpoint;
    }
  });

  it("saves multiline header Remarks and reads them back without changing EntryType", async () => {
    mount(); await fetchDmr();
    fireEvent.click(screen.getByRole("button", { name: "Edit & Update in SAP" }));
    fireEvent.change(screen.getByRole("textbox", { name: "Remarks" }), { target: { value: "Checked invoice\nUnload at bay 2" } });
    fireEvent.click(screen.getByRole("button", { name: "Save to SAP" }));
    await waitFor(() => expect(mocks.submit).toHaveBeenCalledTimes(1));
    expect(mocks.submit.mock.calls[0][1]).toEqual({ Remarks: "Checked invoice\nUnload at bay 2" });
    expect(mocks.rows[0].EntryType).toBe("OUT");
    expect(screen.getByRole("textbox", { name: "Remarks" })).toHaveValue("Checked invoice\nUnload at bay 2");
    cleanup(); mount("/dmr/1000260001");
    expect(screen.getByRole("textbox", { name: "Remarks" })).toHaveValue("Checked invoice\nUnload at bay 2");
  });

  it("loads returned values into Create-equivalent Change header fields", async () => {
    mount(); await fetchDmr();
    expect(screen.getByRole("textbox", { name: "DC/Invoice Number" })).toHaveValue("INV-007");
    expect(screen.getByRole("textbox", { name: "Mode of Transport" })).toHaveValue("ROAD");
    expect(screen.getByRole("textbox", { name: "sgst" })).toHaveValue("0");
    expect(screen.getByRole("textbox", { name: "Vehicle Report Date & Time" })).toHaveValue("07-12-2026 10:31");
    expect(mocks.submit).not.toHaveBeenCalled();
  });
  it("updates one configured field with its actual key and refreshes the saved display", async () => {
    mount(); await fetchDmr();
    fireEvent.click(screen.getByRole("button", { name: "Edit & Update in SAP" }));
    fireEvent.change(screen.getByRole("textbox", { name: "DC/Invoice Number" }), { target: { value: "INV-008" } });
    fireEvent.click(screen.getByRole("button", { name: "Save to SAP" }));
    await waitFor(() => expect(mocks.submit).toHaveBeenCalledTimes(1));
    expect(mocks.submit.mock.calls[0][1]).toEqual({ InvoiceNo: "INV-008" });
    expect(screen.getByRole("textbox", { name: "DC/Invoice Number" })).toHaveValue("INV-008");
    expect(mocks.rows[0].VehicleReportTime).toBe("10:31:47");
    expect(mocks.rows[0].SgstAmount).toBe(0);
  });
  it("shows the selected saved record read-only in Display, without SAP writes", () => {
    mount("/dmr/1000260001");
    expect(screen.getByRole("textbox", { name: "DC/Invoice Number" })).toHaveValue("INV-007");
    expect(screen.getByRole("textbox", { name: "DC/Invoice Number" })).toHaveAttribute("readonly");
    expect(screen.getByRole("textbox", { name: "Mode of Transport" })).toHaveValue("ROAD");
    expect(screen.getByText("M1")).toBeInTheDocument();
    expect(mocks.submit).not.toHaveBeenCalled();
  });
  it("does not fall back to another record when the requested Gate is absent", () => {
    mount("/dmr/999");
    expect(screen.getByRole("status")).toBeInTheDocument();
    expect(screen.queryByRole("textbox", { name: "DC/Invoice Number" })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /Invoice attachments for/ })).not.toBeInTheDocument();
    expect(mocks.submit).not.toHaveBeenCalled();
  });
  it("preserves posted-record edit restrictions", async () => {
    mocks.rows[0].GateStatus = "GR POSTED";
    mount(); await fetchDmr();
    expect(screen.queryByRole("button", { name: "Edit & Update in SAP" })).not.toBeInTheDocument();
    expect(mocks.submit).not.toHaveBeenCalled();
  });
  it("shows read failures without displaying a saved record from another source", () => {
    mocks.error = { message: "SAP read failed" };
    mount("/dmr/1000260001");
    expect(screen.getByRole("alert")).toBeInTheDocument();
    expect(screen.queryByRole("textbox", { name: "DC/Invoice Number" })).not.toBeInTheDocument();
  });
});
vi.mock("@/lib/auth", () => ({ useAuth: () => ({ can: () => true, user: {id:"form-test-user"} }) }));
