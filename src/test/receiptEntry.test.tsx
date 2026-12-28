import { act, cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import DMRNew from "@/pages/DMRNew";
vi.mock("@/hooks/useDmrAttachment", () => ({ useDmrAttachment: () => ({ file: null, pending: null, error: "", busy: false, select: vi.fn(), prepare: vi.fn() }) }));
vi.mock("@/hooks/useDmrDraft", () => ({ useDmrDraft: () => ({ available: false, draft: null, error: "" }) }));
vi.mock("@/hooks/useDmrInvoiceCheck", () => ({ useDmrInvoiceCheck: () => ({ blocked: false, invoiceKey: "invoice_no", message: "", invalid: false, checking: false }) }));
import type { SapApi } from "@/lib/sapApisStore";
import type { CreateResult } from "@/hooks/useSapCreate";

const mocks = vi.hoisted(() => ({
  apis: [] as SapApi[], confirm: vi.fn(), success: vi.fn(), error: vi.fn(), submit: vi.fn(), lookup: vi.fn(), reset: vi.fn(), history: vi.fn().mockResolvedValue(false),
}));
vi.mock("@/lib/receiptHistory", () => ({ recordReceiptEvent: mocks.history }));
vi.mock("@/lib/sapConnection", () => ({ useSapConnection: () => {} }));
vi.mock("@/lib/sapApisStore", () => ({ GATE_AMOUNT_KEYS: [], useSapApis: () => mocks.apis }));
vi.mock("@/lib/alerts", () => ({ confirmAction: mocks.confirm, alertSuccess: mocks.success, alertError: mocks.error }));
vi.mock("@/hooks/useSapCreate", async () => {
  const { useState } = await import("react");
  return { useSapCreate: () => {
    const [loading, setLoading] = useState(false);
    return { loading, proxyConfigured: true, submit: async (...args: unknown[]) => {
      setLoading(true);
      try { return await mocks.submit(...args); } finally { setLoading(false); }
    } };
  } };
});
vi.mock("@/hooks/useSapPoLookup", async () => {
  const { useCallback, useState } = await import("react");
  return { useSapPoLookup: () => {
    const [lines, setLines] = useState<Record<string, string>[]>([]);
    const [loading, setLoading] = useState(false);
    const reset = useCallback(() => { mocks.reset(); setLines([]); setLoading(false); }, []);
    return { lines, loading, reset, error: null, notFound: false, lookup: async (po: string) => {
      setLoading(true);
      const result = await mocks.lookup(po);
      setLines(result ?? []);
      setLoading(false);
    } };
  } };
});

function api(endpoint = "/sap/example/GateHeader", entryType?: string): SapApi {
  return {
    name: "Create DMR", method: "POST", status: "Active", endpoint, childKey: "_Item",
    requestHeaderFields: [
      { key: "Plant", label: "Plant", type: "string", required: true },
      ...(entryType !== undefined ? [{ key: "EntryType", label: "Entry Type", type: "string" as const, defaultValue: entryType }] : []),
    ],
    requestItemFields: [
      { key: "Material", label: "Material", type: "string", required: true },
      { key: "Quantity", label: "Quantity", type: "number", required: true },
      { key: "Unit", label: "Unit", type: "string", defaultValue: "EA" },
    ],
  } as SapApi;
}
function mount(ocr?: { header: Record<string, string>; items: Record<string, string>[] }) {
  render(<MemoryRouter initialEntries={[{ pathname: "/dmr/new", state: ocr ? { ocr } : null }]}>
    <Routes><Route path="/dmr/new" element={<DMRNew />} /><Route path="/dmr/sap-gate-entries" element={<div>Saved receipt list</div>} /></Routes>
  </MemoryRouter>);
}
async function choose(type: "DMR" | "DSR" | "DER") {
  fireEvent.click(screen.getByRole("radio", { name: new RegExp(`^${type} `) }));
  await waitFor(() => expect(screen.getByRole("radio", { name: new RegExp(`^${type} `) })).toHaveAttribute("aria-checked", "true"));
}
function fill() {
  fireEvent.change(screen.getByRole("textbox", { name: "Plant" }), { target: { value: "1000" } });
  fireEvent.change(screen.getByRole("textbox", { name: "Material" }), { target: { value: "M1" } });
  fireEvent.change(screen.getByRole("textbox", { name: "Quantity" }), { target: { value: "2.75" } });
}
beforeEach(() => {
  localStorage.clear(); mocks.history.mockResolvedValue(true);
  mocks.apis = [api()];
  mocks.confirm.mockResolvedValue(true);
  mocks.submit.mockResolvedValue({ ok: false, error: "SAP rejected" });
  mocks.lookup.mockResolvedValue([]);
  Element.prototype.scrollIntoView = vi.fn();
});
afterEach(() => { cleanup(); vi.clearAllMocks(); });

describe("M2 receipt forms", () => {
  it("sends reviewed amounts, never the unmatched invoice reference total", async () => {
    mocks.lookup.mockResolvedValue([{ PoNumber: "410024555", PoItem: "30", Material: "M1", Unit: "TON", Plant: "1000" }, { PoNumber: "410024555", PoItem: "40", Material: "M1", Unit: "TON", Plant: "1000" }]);
    mount({ header: { Plant: "1000", PoNumber: "410024555", TotalAmount: "204392" }, items: [{ Quantity: "35.24", invoice_value: "173213.41" }] });
    fireEvent.click(screen.getByRole("button", { name: /^Enter$/ }));
    await waitFor(() => expect(screen.getAllByRole("textbox", { name: /^Material$/ })).toHaveLength(2));
    for (const input of screen.getAllByRole("textbox", { name: /^Quantity$/ })) fireEvent.change(input, { target: { value: "1" } });
    fireEvent.click(screen.getByRole("button", { name: /^Save DMR$/ }));
    await waitFor(() => expect(mocks.submit).toHaveBeenCalledTimes(1));
    expect(mocks.submit.mock.calls[0][0]).toMatchObject({ TotalInvoiceValue: 0, TotalAmount: 0 });
    expect(mocks.submit.mock.calls[0][0]._Item).toHaveLength(2);
    expect(mocks.submit.mock.calls[0][0]._Item.every((item: Record<string, unknown>) => !Object.prototype.hasOwnProperty.call(item, "invoice_value"))).toBe(true);
  });
  it("clearly identifies a missing extracted invoice value rather than treating tax as its value", async () => {
    mocks.lookup.mockResolvedValue([{ PoNumber: "410024555", PoItem: "30", Material: "M1", Unit: "TON", Plant: "1000" }, { PoNumber: "410024555", PoItem: "40", Material: "M1", Unit: "TON", Plant: "1000" }]);
    mount({ header: { Plant: "1000", PoNumber: "410024555", sgst: "15589.21" }, items: [{ Quantity: "35.24" }] });
    fireEvent.click(screen.getByRole("button", { name: /^Enter$/ }));
    await waitFor(() => expect(screen.getByText("Original OCR invoice value: Not extracted")).toBeInTheDocument());
    expect(screen.getByText(/Tax alone is not the invoice value/)).toBeInTheDocument();
    expect(mocks.submit).not.toHaveBeenCalled();
  });
  it.each(["DMR", "DSR", "DER"] as const)("%s keeps invoice totals visible after multiple PO items and repeated Enter", async type => {
    mocks.lookup.mockResolvedValue(Array.from({ length: 10 }, (_, index) => ({ PoNumber: "410024555", PoItem: String(30 + index * 10), Material: "13000026", Unit: "TON", Plant: "1000" })));
    render(<MemoryRouter initialEntries={[{ pathname: "/dmr/new", state: { receiptType: type, ocr: { header: { Plant: "1000", PoNumber: "410024555", TotalAmount: "204392" }, items: [{ Material: "", Quantity: "35.24", Unit: "TM", invoice_value: "173213.41" }] } } }]}><DMRNew /></MemoryRouter>);
    fireEvent.click(screen.getByRole("button", { name: /^Enter$/ }));
    await waitFor(() => expect(screen.getAllByRole("textbox", { name: /^Material$/ })).toHaveLength(10));
    expect(screen.getByText(/Original OCR invoice value: ₹1,73,213/)).toBeInTheDocument();
    expect(screen.getByText(/Reference amounts are not submitted to SAP/)).toBeInTheDocument();
    expect(screen.getAllByRole("textbox", { name: /^Unit$/ }).every(input => (input as HTMLInputElement).value === "TON")).toBe(true);
    fireEvent.click(screen.getByRole("button", { name: /^Enter$/ }));
    await waitFor(() => expect(mocks.lookup).toHaveBeenCalledTimes(2));
    expect(screen.getByText(/Original OCR payable value: ₹2,04,392/)).toBeInTheDocument();
    expect(mocks.submit).not.toHaveBeenCalled();
  });
  it.each(["DMR", "DSR", "DER"] as const)("%s displays all fetched PO items and retains unmatched OCR quantity for review", async type => {
    const lines = Array.from({ length: 10 }, (_, index) => ({ PoNumber: "410024555", PoItem: String(30 + index * 10), Material: "13000026", Unit: "TON", Plant: "1000", OpenQuantity: String(index + 50) }));
    mocks.lookup.mockResolvedValue(lines);
    render(<MemoryRouter initialEntries={[{ pathname: "/dmr/new", state: { receiptType: type, ocr: { header: { Plant: "1000", PoNumber: "410024555" }, items: [{ Material: "", Quantity: "35.24" }] } } }]}><DMRNew /></MemoryRouter>);
    fireEvent.click(screen.getByRole("button", { name: /^Enter$/ }));
    await waitFor(() => expect(screen.getAllByRole("textbox", { name: /^Material$/ })).toHaveLength(10));
    expect(screen.getAllByRole("textbox", { name: /^Material$/ }).every(input => (input as HTMLInputElement).value === "13000026")).toBe(true);
    expect(screen.getAllByRole("textbox", { name: /^Quantity$/ }).every(input => (input as HTMLInputElement).value === "")).toBe(true);
    expect(screen.getByText(/Quantity: 35.24/)).toBeInTheDocument();
    expect(screen.getByText(/10 PO items displayed/)).toBeInTheDocument();
    fireEvent.change(screen.getAllByRole("textbox", { name: /^Quantity$/ })[2], { target: { value: "20" } });
    fireEvent.click(screen.getByRole("button", { name: /^Enter$/ }));
    await waitFor(() => expect(mocks.lookup).toHaveBeenCalledTimes(2));
    expect(screen.getAllByRole("textbox", { name: /^Material$/ })).toHaveLength(10);
    expect(screen.getAllByRole("textbox", { name: /^Quantity$/ })[2]).toHaveValue("20");
    expect(mocks.submit).not.toHaveBeenCalled();
  });
  it.each(["DMR", "DSR", "DER"] as const)("%s fills empty OCR Material from PO Enter without changing invoice quantity or writing SAP", async type => {
    mocks.lookup.mockResolvedValue([{ PoNumber: "410024705", PoItem: "10", Material: "12005260", Plant: "1000", Unit: "EA", OpenQuantity: "500" }]);
    render(<MemoryRouter initialEntries={[{ pathname: "/dmr/new", state: { receiptType: type, ocr: { header: { Plant: "1000", PoNumber: "410024705" }, items: [{ Material: "", Quantity: "35.09", Unit: "" }] } } }]}><DMRNew /></MemoryRouter>);
    fireEvent.click(screen.getByRole("button", { name: /^Enter$/ }));
    await waitFor(() => expect(screen.getByRole("textbox", { name: "Material" })).toHaveValue("12005260"));
    expect(screen.getByRole("textbox", { name: "Quantity" })).toHaveValue("35.09");
    expect(screen.getByRole("textbox", { name: "Unit" })).toHaveValue("EA");
    expect(mocks.lookup).toHaveBeenCalledWith("410024705");
    expect(mocks.submit).not.toHaveBeenCalled();
  });
  it.each(['DMR', 'DSR', 'DER'] as const)('%s discard creates nothing and clears unsaved entries', async type => {
    mount(); await choose(type); fill();
    mocks.confirm.mockResolvedValueOnce(false);
    fireEvent.click(screen.getByRole('button', { name: `Save ${type}` }));
    await waitFor(() => expect(screen.getByRole('textbox', { name: 'Material' })).toHaveValue(''));
    expect(mocks.submit).not.toHaveBeenCalled();
    expect(mocks.history).not.toHaveBeenCalled();
  });
  it.each(['DSR', 'DER'] as const)('%s registration failure locks SAP save and tab changes; retry registers without another SAP create', async type => {
    mocks.submit.mockResolvedValue({ ok: true, data: { GateId: '2007260126' } });
    mocks.history.mockResolvedValueOnce(false).mockResolvedValueOnce(true);
    mount(); await choose(type); fill();
    fireEvent.click(screen.getByRole('button', { name: `Save ${type}` }));
    await screen.findByRole('button', { name: 'Retry registration' });
    expect(screen.getByRole('button', { name: `Save ${type}` })).toBeDisabled();
    expect(screen.getByRole('radio', { name: /^DMR / })).toBeDisabled();
    expect(mocks.success).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole('button', { name: 'Retry registration' }));
    await screen.findByText('Saved receipt list');
    expect(mocks.submit).toHaveBeenCalledTimes(1);
    expect(mocks.history.mock.calls.map(call => call.slice(0, 4))).toEqual([['2007260126', 'created', { type }, type], ['2007260126', 'created', { type }, type]]);
  });
  it.each(["DMR", "DSR", "DER"] as const)("%s refuses update-only configuration instead of dispatching SAP creation", async type => {
    mocks.apis = [{ ...api(), name: "Update DMR Based on Gate ID", method: "PATCH", status: "Active", requestItemFields: [] }];
    mount();
    if (type !== "DMR") await choose(type);
    expect(screen.getByRole("button", { name: `Save ${type}` })).toBeDisabled();
    fireEvent.click(screen.getByRole("button", { name: `Save ${type}` }));
    expect(mocks.submit).not.toHaveBeenCalled();
  });
  it("initializes hidden EntryType when settings arrive after opening", async () => {
    mocks.apis = [];
    const mounted = render(<MemoryRouter><DMRNew /></MemoryRouter>);
    mocks.apis = [api("/configured/create", "")];
    mounted.rerender(<MemoryRouter><DMRNew /></MemoryRouter>);
    fireEvent.change(screen.getByRole("textbox", { name: "Plant" }), { target: { value: "1000" } });
    fireEvent.click(screen.getByRole("button", { name: "Save DMR" }));
    await waitFor(() => expect(mocks.submit).toHaveBeenCalledTimes(1));
    expect(mocks.submit.mock.calls[0][0].EntryType).toBe("IN");
  });
  it.each(["DMR", "DSR", "DER"] as const)("%s shows the same fields and saves hidden EntryType as IN with header Remarks", async (type) => {
    const configured = api("/sap/example/GateHeader", "");
    configured.requestHeaderFields?.push({ key: "VehicleNo", label: "Vehicle Number", type: "string" });
    mocks.apis = [configured];
    mount(); await choose(type);
    expect(screen.queryByRole("textbox", { name: "EntryType" })).not.toBeInTheDocument();
    expect(screen.getByRole("textbox", { name: "Vehicle Number" })).toBeInTheDocument();
    expect(screen.getByRole("textbox", { name: "Remarks" })).toBeInTheDocument();
    fill();
    fireEvent.change(screen.getByRole("textbox", { name: "Remarks" }), { target: { value: "Invoice checked\nUnload at bay 2" } });
    fireEvent.click(screen.getByRole("button", { name: `Save ${type}` }));
    await waitFor(() => expect(mocks.submit).toHaveBeenCalledTimes(1));
    expect(mocks.submit.mock.calls[0][0]).toMatchObject({ EntryType: "IN", Remarks: "Invoice checked\nUnload at bay 2" });
  });
  it("defaults response-derived hidden EntryType to IN", async () => {
    const configured = api("/configured/create");
    configured.requestHeaderFields = [];
    configured.responseHeaderFields = [{ key: "entry_type", label: "Entry Type", type: "string" }];
    mocks.apis = [configured];
    mount(); fill();
    fireEvent.click(screen.getByRole("button", { name: "Save DMR" }));
    await waitFor(() => expect(mocks.submit).toHaveBeenCalledTimes(1));
    expect(mocks.submit.mock.calls[0][0].entry_type).toBe("IN");
  });
  it("sends entered invoice, transport, weights and calculated totals in GateHeader creation", async () => {
    const configured = api();
    configured.requestHeaderFields?.push(
      { key: "invoice_no", label: "Invoice", type: "string" },
      { key: "invoice_date", label: "Invoice Date", type: "date" },
      { key: "mode_of_transport", label: "Transport", type: "string" },
    );
    configured.requestItemFields?.push({ key: "invoice_value", label: "Invoice Value", type: "number" });
    mocks.apis = [configured];
    mount(); fill();
    fireEvent.change(screen.getByRole("textbox", { name: "DC/Invoice Number" }), { target: { value: "INV-2026-0456" } });
    fireEvent.change(screen.getByLabelText("Gross Weight"), { target: { value: "100.125" } });
    fireEvent.change(screen.getByLabelText("Invoice Value"), { target: { value: "125.50" } });
    fireEvent.click(screen.getByRole("combobox", { name: "Mode of Transport" }));
    fireEvent.click(await screen.findByRole("option", { name: /^ROAD$/ }));
    fireEvent.click(screen.getByRole("button", { name: "Save DMR" }));
    await waitFor(() => expect(mocks.submit).toHaveBeenCalledTimes(1));
    expect(mocks.submit.mock.calls[0][0]).toMatchObject({ InvoiceNo: "INV-2026-0456", TransportType: "ROAD", GrossWeight: 100.125, TotalInvoiceValue: 125.5, TotalAmount: 125.5 });
    expect(mocks.submit.mock.calls[0][0]._Item[0]).not.toHaveProperty("invoice_value");
    expect(mocks.submit.mock.calls[0][0]).not.toHaveProperty("GateId");
  });
  it.each(["ROAD", "WATER", "AIR", "SEA WATER"])("submits selected transport %s under the configured key", async (mode) => {
    const configured = api("/configured/create");
    configured.requestHeaderFields?.push({ key: "ModeOfTransport", label: "Transport", type: "string" });
    mocks.apis = [configured];
    mount(); fill();
    fireEvent.click(screen.getByRole("combobox", { name: "Mode of Transport" }));
    fireEvent.click(await screen.findByRole("option", { name: new RegExp(`^${mode}$`) }));
    fireEvent.click(screen.getByRole("button", { name: "Save DMR" }));
    await waitFor(() => expect(mocks.submit).toHaveBeenCalledTimes(1));
    expect(mocks.submit.mock.calls[0][0]).toMatchObject({ ModeOfTransport: mode });
    expect(mocks.submit.mock.calls[0][0]).not.toHaveProperty("mode_of_transport");
  });
  it("retains an existing OCR transport value until a new mode is selected", async () => {
    const configured = api("/configured/create");
    configured.requestHeaderFields?.push({ key: "ModeOfTransport", label: "Transport", type: "string" });
    mocks.apis = [configured];
    mount({ header: { ModeOfTransport: "Rail" }, items: [] });
    fill();
    fireEvent.click(screen.getByRole("button", { name: "Save DMR" }));
    await waitFor(() => expect(mocks.error).toHaveBeenCalled());
    expect(mocks.submit.mock.calls[0][0]).toMatchObject({ ModeOfTransport: "Rail" });
  });
  it("defaults to DMR and switches clean forms without confirmation", async () => {
    mount();
    expect(screen.getByRole("radio", { name: /^DMR / })).toHaveAttribute("aria-checked", "true");
    await choose("DSR");
    await choose("DER");
    expect(mocks.confirm).not.toHaveBeenCalled();
    expect(mocks.submit).not.toHaveBeenCalled();
  });
  it("retains entries on Cancel and discards them on confirmed switch, including returning", async () => {
    mount(); fill();
    mocks.confirm.mockResolvedValueOnce(false);
    fireEvent.click(screen.getByRole("radio", { name: /^DSR / }));
    await waitFor(() => expect(mocks.confirm).toHaveBeenCalledTimes(1));
    expect(screen.getByRole("textbox", { name: "Material" })).toHaveValue("M1");
    expect(screen.getByRole("radio", { name: /^DMR / })).toHaveAttribute("aria-checked", "true");
    await choose("DSR");
    expect(screen.getByRole("textbox", { name: "Material" })).toHaveValue("");
    fireEvent.change(screen.getByRole("textbox", { name: "Material" }), { target: { value: "SERVICE" } });
    await choose("DER"); await choose("DMR");
    expect(screen.getByRole("textbox", { name: "Material" })).toHaveValue("");
    expect(screen.getByRole("textbox", { name: "Quantity" })).toHaveValue("0");
    expect(mocks.confirm).toHaveBeenCalledTimes(3);
  });
  it("does not carry validation errors into a new session", async () => {
    mount();
    fireEvent.click(screen.getByRole("button", { name: "Save DMR" }));
    expect(screen.getByRole("textbox", { name: "Plant" })).toHaveAttribute("aria-invalid", "true");
    await choose("DSR");
    expect(screen.getByRole("textbox", { name: "Plant" })).toHaveAttribute("aria-invalid", "false");
    expect(mocks.submit).not.toHaveBeenCalled();
  });
  it("does not let a delayed PO response fill the newly selected type", async () => {
    let resolve: (lines: Record<string, string>[]) => void = () => {};
    mocks.lookup.mockReturnValueOnce(new Promise((done) => { resolve = done; }));
    mount();
    fireEvent.change(screen.getByRole("textbox", { name: "PO Number" }), { target: { value: "00410000810" } });
    fireEvent.click(screen.getByRole("button", { name: "Enter" }));
    await choose("DSR");
    await act(async () => { resolve([{ Material: "OLD", Plant: "9999", OpenQuantity: "4" }]); });
    expect(screen.getByRole("textbox", { name: "Material" })).toHaveValue("");
    expect(screen.getByRole("textbox", { name: "Plant" })).toHaveValue("");
    expect(screen.getByRole("textbox", { name: "PO Number" })).toHaveValue("");
    expect(mocks.reset).toHaveBeenCalled();
  });
  it("applies OCR once to DMR and never reapplies discarded OCR data", async () => {
    mount({ header: { Plant: "1000", PoNumber: "00410000810" }, items: [{ Material: "OCR", Quantity: "3" }] });
    expect(screen.getByRole("textbox", { name: "Material" })).toHaveValue("OCR");
    expect(screen.getByRole("textbox", { name: "PO Number" })).toHaveValue("00410000810");
    await choose("DER"); await choose("DMR");
    expect(screen.getByRole("textbox", { name: "Material" })).toHaveValue("");
    expect(screen.getByRole("textbox", { name: "PO Number" })).toHaveValue("");
  });
  it.each(["DMR", "DSR", "DER"] as const)("%s preserves required and quantity rules and failure values", async (type) => {
    mount(); await choose(type);
    fireEvent.click(screen.getByRole("button", { name: `Save ${type}` }));
    expect(mocks.submit).not.toHaveBeenCalled();
    fill();
    fireEvent.change(screen.getByRole("textbox", { name: "Quantity" }), { target: { value: "-2" } });
    expect(screen.getByRole("textbox", { name: "Quantity" })).toHaveValue("2.75");
    fireEvent.change(screen.getByRole("textbox", { name: "Quantity" }), { target: { value: "" } });
    fireEvent.click(screen.getByRole("button", { name: `Save ${type}` }));
    expect(mocks.submit).not.toHaveBeenCalled();
    fireEvent.change(screen.getByRole("textbox", { name: "Quantity" }), { target: { value: "2.75" } });
    fireEvent.click(screen.getByRole("button", { name: `Save ${type}` }));
    await waitFor(() => expect(mocks.error).toHaveBeenCalled());
    expect(screen.getByRole("textbox", { name: "Quantity" })).toHaveValue("2.75");
    expect(screen.getByRole("textbox", { name: "Material" })).toHaveValue("M1");
  });
  it.each(["DMR", "DSR", "DER"] as const)("%s preserves base deep-insert fields and includes supported header weights", async (type) => {
    mount(); await choose(type); fill();
    fireEvent.click(screen.getByRole("button", { name: `Save ${type}` }));
    await waitFor(() => expect(mocks.submit).toHaveBeenCalledTimes(1));
    expect(mocks.submit.mock.calls[0][0]).toEqual({ Plant: "1000", EntryType: "IN", GrossWeight: 0, NetWeight: 0, _Item: [{ Material: "M1", Plant: "1000", Quantity: 2.75, StorageLocation: "", Unit: "EA" }] });
    expect(mocks.submit.mock.calls[0][1]).toEqual({ headerFields: [], itemFields: [], childKey: "_Item" });
  });
  it.each(["DMR", "DSR", "DER"] as const)("%s keeps configured-field requests but sends IN", async (type) => {
    mocks.apis = [api("/configured/create", "CUSTOM")];
    mount(); await choose(type); fill();
    fireEvent.click(screen.getByRole("button", { name: `Save ${type}` }));
    await waitFor(() => expect(mocks.submit).toHaveBeenCalledTimes(1));
    expect(mocks.submit.mock.calls[0][0]).toEqual({ Plant: "1000", EntryType: "IN", _Item: [{ Material: "M1", Quantity: "2.75", Unit: "EA" }] });
  });
  it.each(["DMR", "DSR", "DER"] as const)("%s sends IN instead of a configured category in deep insert", async (type) => {
    mocks.apis = [api("/sap/example/GateHeader", "CUSTOM")];
    mount(); await choose(type); fill();
    fireEvent.click(screen.getByRole("button", { name: `Save ${type}` }));
    await waitFor(() => expect(mocks.submit).toHaveBeenCalledTimes(1));
    expect(mocks.submit.mock.calls[0][0]).toEqual({ Plant: "1000", EntryType: "IN", GrossWeight: 0, NetWeight: 0, _Item: [{ Material: "M1", Plant: "1000", Quantity: 2.75, StorageLocation: "", Unit: "EA" }] });
  });
  it.each(["DMR", "DSR", "DER"] as const)("%s ignores OCR Material EntryType and saves once with IN", async (type) => {
    mocks.apis = [api("/sap/example/GateHeader", "")];
    mocks.submit.mockResolvedValue({ ok: true, data: { GateId: "2007260999" } });
    render(<MemoryRouter initialEntries={[{ pathname: "/dmr/new", state: { receiptType: type, ocr: { header: { Plant: "1000", EntryType: "Material", entry_type: "Material" }, items: [{ Material: "M1", Quantity: "2.75", Unit: "EA" }] } } }]}>
      <Routes><Route path="/dmr/new" element={<DMRNew />} /><Route path="/dmr/sap-gate-entries" element={<div>Saved receipt list</div>} /></Routes>
    </MemoryRouter>);
    fireEvent.click(screen.getByRole("button", { name: `Save ${type}` }));
    await screen.findByText("Saved receipt list");
    expect(mocks.submit).toHaveBeenCalledTimes(1);
    expect(mocks.submit.mock.calls[0][0]).toMatchObject({ EntryType: "IN", _Item: [{ Material: "M1", Quantity: 2.75 }] });
  });
  it("discards pending OCR on a switch made before API settings arrive", async () => {
    mocks.apis = [];
    mount({ header: { Plant: "OCR-OLD" }, items: [] });
    await choose("DSR");
    mocks.apis = [api()];
    await choose("DMR");
    expect(screen.getByRole("textbox", { name: "Plant" })).toHaveValue("");
  });
  it("blocks switching during save and retains successful navigation", async () => {
    let resolve: (result: CreateResult) => void = () => {};
    mocks.submit.mockReturnValueOnce(new Promise((done) => { resolve = done; }));
    mount(); await choose("DSR"); fill();
    fireEvent.click(screen.getByRole("button", { name: "Save DSR" }));
    expect(screen.getByRole("radio", { name: /^DER / })).toBeDisabled();
    await act(async () => { resolve({ ok: true, data: { GateId: "2008260036" } }); });
    expect(mocks.success).toHaveBeenCalledWith("DSR created", [{ label: "Gate ID", value: "2008260036" }]);
    expect(screen.getByText("Saved receipt list")).toBeInTheDocument();
    expect(mocks.history).toHaveBeenCalledWith("2008260036", "created", { type: "DSR" }, "DSR", expect.any(Function));
  });
});
vi.mock("@/lib/auth", () => ({ useAuth: () => ({ can: () => true, user: {id:"form-test-user"} }) }));
