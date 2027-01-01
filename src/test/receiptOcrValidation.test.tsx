import { act, cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import DMRNew from "@/pages/DMRNew";
vi.mock("@/hooks/useDmrAttachment", () => ({ useDmrAttachment: () => ({ file: null, files: mocks.files, pending: null, error: "", busy: false, select: vi.fn(), prepare: vi.fn() }) }));
vi.mock("@/hooks/useDmrDraft", () => ({ useDmrDraft: () => ({ available: false, draft: null, error: "" }) }));
vi.mock("@/hooks/useDmrInvoiceCheck", () => ({ useDmrInvoiceCheck: () => ({ blocked: false, invoiceKey: "invoice_no", message: "", invalid: false, checking: false }) }));
vi.mock("@/lib/auth", () => ({ useAuth: () => ({ can: () => mocks.allowed, user: { id: "test-user" } }) }));
import OCRCapture from "@/pages/OCRCapture";
import type { SapApi } from "@/lib/sapApisStore";
import { setUserScope } from "@/lib/userScope";

const mocks = vi.hoisted(() => ({ toastError: vi.fn(), apis: [] as SapApi[], files: [] as File[], allowed: true, invoke: vi.fn(), lookup: vi.fn(), submit: vi.fn(), confirm: vi.fn(), success: vi.fn() }));
vi.mock("sonner", async original => ({ ...await original<typeof import("sonner")>(), toast: { error: mocks.toastError, success: vi.fn(), warning: vi.fn() } }));
vi.mock("@/lib/sapConnection", () => ({ useSapConnection: () => {} }));
vi.mock("@/lib/sapApisStore", () => ({ GATE_AMOUNT_KEYS: [], useSapApis: () => mocks.apis }));
vi.mock("@/integrations/supabase/client", () => ({ supabase: { functions: { invoke: mocks.invoke } } }));
vi.mock("@/lib/alerts", () => ({ confirmAction: mocks.confirm, alertSuccess: mocks.success, alertError: vi.fn() }));
vi.mock("@/hooks/useSapCreate", () => ({ useSapCreate: () => ({ loading: false, proxyConfigured: true, submit: mocks.submit }) }));
vi.mock("@/hooks/useSapPoLookup", async () => {
  const { useState, useRef, useCallback } = await import("react");
  return { useSapPoLookup: () => {
    const [lines, setLines] = useState<Record<string, string>[]>([]);
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const [notFound, setNotFound] = useState(false);
    const id = useRef(0);
    const reset = useCallback(() => { id.current++; setLines([]); setLoading(false); setError(null); setNotFound(false); }, []);
    return { ready: true, lines, loading, error, notFound, reset, lookup: async (po: string) => {
      const request = ++id.current; setLines([]); setLoading(true); setError(null); setNotFound(false);
      try { const rows = await mocks.lookup(po); if (request === id.current) { setLines(rows); setNotFound(!rows.length); } }
      catch { if (request === id.current) setError("Network failed"); }
      finally { if (request === id.current) setLoading(false); }
    } };
  } };
});
const po = "00410000810";
const sapLine = { PoNumber: po, PoItem: "10", Material: "M1", Unit: "EA", OpenQuantity: "10", Vendor: "V1", GstNumber: "GST1", Plant: "1000" };
const extracted = { header: { TotalInvoiceValue: 125, TotalAmount: 125, Plant: "1000", po_number: po, Vendor: "V1", GstNumber: "GST1" }, items: [{ Material: "M1", Quantity: "2.75", Unit: "EA" }], confidence: { Vendor: 0.3 }, confidenceThreshold: 0.8, highlightLowConfidence: true };
function mount(start = "/ocr", state?: unknown) {
  render(<MemoryRouter initialEntries={[{ pathname: start, state }]}><Routes>
    <Route path="/ocr" element={<OCRCapture />} /><Route path="/dmr/new" element={<DMRNew />} />
    <Route path="/dmr/sap-gate-entries" element={<div>Saved</div>} />
  </Routes></MemoryRouter>);
}
async function extract(type: string) {
  fireEvent.click(screen.getByRole("radio", { name: new RegExp(`^${type} `) }));
  const upload = document.querySelector('input[accept=".pdf,.jpg,.jpeg,.png,.webp"]');
  if (!upload) throw new Error("Upload missing");
  fireEvent.change(upload, { target: { files: [new File(["invoice"], "invoice.pdf", { type: "application/pdf" })] } });
  fireEvent.click(screen.getByRole("button", { name: "Extract with AI" }));
  await waitFor(() => expect(screen.getByRole("button", { name: `Save ${type}` })).toBeInTheDocument());
  await waitFor(() => expect(screen.getByRole("textbox", { name: "PO Number" })).toHaveValue(po));
}
async function enter() {
  fireEvent.click(screen.getByRole("button", { name: "Enter" }));
  await waitFor(() => expect(screen.getByRole("button", { name: "Enter" })).not.toBeDisabled());
}
beforeEach(() => {
  setUserScope({ userId: "test-user", ready: true, role: { id: "admin", name: "Admin", is_master: true }, plant: { id: "p1000", code: "1000", name: "Main Plant" } });
  mocks.files = []; mocks.allowed = true;
  mocks.apis = [{ name: "Create DMR", method: "POST", status: "Active", endpoint: "/sap/example/GateHeader", childKey: "_Item", requestHeaderFields: [
    { key: "Plant", label: "Plant", type: "string", required: true }, { key: "Vendor", label: "Vendor", type: "string" }, { key: "GstNumber", label: "GST", type: "string" },
  ], requestItemFields: [{ key: "Material", label: "Material", type: "string", required: true }, { key: "Quantity", label: "Quantity", type: "number", required: true }, { key: "Unit", label: "Unit", type: "string" }] } as SapApi];
  mocks.invoke.mockResolvedValue({ data: extracted, error: null }); mocks.lookup.mockResolvedValue([sapLine]);
  mocks.submit.mockResolvedValue({ ok: false, error: "Rejected" }); mocks.confirm.mockResolvedValue(true);
  Element.prototype.scrollIntoView = vi.fn();
});
afterEach(() => { cleanup(); setUserScope(null); vi.clearAllMocks(); vi.unstubAllGlobals(); });

describe("M3 OCR and validation flows", () => {
  it.each(["DMR", "DSR", "DER"])("%s keeps its Tare Weight visibility and saves PO VendorGstNo", async type => {
    mocks.apis[0].requestHeaderFields.push({ key: "TareWeight", label: "Tare Weight", type: "number", required: true });
    mocks.lookup.mockResolvedValue([{ ...sapLine, GstNumber: undefined, VendorGstNo: "36AABCG1234N1ZS" }]);
    mount("/dmr/new", { receiptType: type });
    fireEvent.change(screen.getByRole("textbox", { name: "PO Number" }), { target: { value: po } });
    await enter();
    await waitFor(() => expect(screen.getByRole("textbox", { name: "Vendor GST" })).toHaveValue("36AABCG1234N1ZS"));
    if (type === "DMR") fireEvent.change(screen.getByRole("spinbutton", { name: "Tare Weight" }), { target: { value: "12.75" } });
    else expect(screen.queryByRole("spinbutton", { name: "Tare Weight" })).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: `Save ${type}` }));
    await waitFor(() => expect(mocks.submit).toHaveBeenCalledTimes(1));
    expect(mocks.submit.mock.calls[0][0]).toMatchObject({ VendorGstNo: "36AABCG1234N1ZS" });
    if (type === "DMR") expect(mocks.submit.mock.calls[0][0]).toHaveProperty("TareWeight", 12.75);
    else expect(mocks.submit.mock.calls[0][0]).not.toHaveProperty("TareWeight");
  });
  it("requires one target plant before extraction and retains uploads while selecting it", async () => {
    const role = { id: "admin", name: "Admin", is_master: true };
    setUserScope({ userId: "test-user", ready: true, role, plant: null, plants: [] });
    mount();
    fireEvent.change(screen.getByLabelText("Upload invoice pages"), { target: { files: [new File(["invoice"], "retained.pdf", { type: "application/pdf" })] } });
    expect(screen.getByRole("button", { name: "Extract with AI" })).toBeDisabled();
    fireEvent.click(screen.getByRole("button", { name: "Extract with AI" }));
    expect(mocks.invoke).not.toHaveBeenCalled();
    act(() => setUserScope({ userId: "test-user", ready: true, role, plant: null, plants: [{ id: "p1000", code: "1000", name: "Main" }, { id: "p2007", code: "2007", name: "Invoice" }] }));
    expect(screen.getByRole("button", { name: "Extract with AI" })).toBeDisabled();
    act(() => setUserScope({ userId: "test-user", ready: true, role, plant: { id: "p1000", code: "1000", name: "Main" } }));
    expect(screen.getByRole("button", { name: "Extract with AI" })).not.toBeDisabled();
    fireEvent.click(screen.getByRole("button", { name: "Extract with AI" }));
    await waitFor(() => expect(screen.getByRole("textbox", { name: "Quantity" })).toHaveValue("2.75"));
    expect(mocks.invoke).toHaveBeenCalledTimes(1);
  });
  it.each(["DMR", "DSR", "DER"])("%s defaults manual plant from a single admin selection without an error banner", async (type) => {
    setUserScope({ userId: "test-user", ready: true, role: { id: "admin", name: "Admin", is_master: true }, plant: null, plants: [{ id: "p1000", code: "1000", name: "Main Plant" }] });
    mount("/dmr/new", { receiptType: type });
    await waitFor(() => expect(screen.getByRole("combobox", { name: "Plant" })).toHaveTextContent("1000"));
    expect(screen.queryByRole("region", { name: "Plant validation" })).not.toBeInTheDocument();
  });
  it("does not show a premature missing-plant error on a blank manual form", () => {
    setUserScope({ userId: "test-user", ready: true, role: { id: "admin", name: "Admin", is_master: true }, plant: null, plants: [] });
    mount("/dmr/new");
    expect(screen.queryByRole("region", { name: "Plant validation" })).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Save DMR" })).toBeDisabled();
  });
  it.each(["DMR", "DSR", "DER"])("%s opens mismatched OCR data, displays plant errors and blocks SAP saving", async (type) => {
    setUserScope({ userId: "test-user", ready: true, role: { id: "admin", name: "Admin", is_master: true }, plant: { id: "p1000", code: "1000", name: "Main Plant" } });
    mocks.invoke.mockResolvedValue({ data: { ...extracted, header: { ...extracted.header, Plant: "2007", po_number: "" }, items: [{ ...extracted.items[0], Plant: "2007" }] }, error: null });
    mocks.files = [new File(["original invoice"], "original.pdf", { type: "application/pdf" })];
    vi.stubGlobal('URL', Object.assign(URL, { createObjectURL: vi.fn().mockReturnValue('blob:original'), revokeObjectURL: vi.fn() }));
    mount();
    fireEvent.click(screen.getByRole("radio", { name: new RegExp(`^${type} `) }));
    fireEvent.change(screen.getByLabelText("Upload invoice pages"), { target: { files: [new File(["invoice"], "invoice.pdf", { type: "application/pdf" })] } });
    fireEvent.click(screen.getByRole("button", { name: "Extract with AI" }));
    await waitFor(() => expect(screen.getByText(`New ${type} Entry`)).toBeInTheDocument());
    await waitFor(() => expect(screen.getByText("Invoice plant: 2007. Selected plant: 1000. Select the matching plant above.")).toBeInTheDocument());
    expect(screen.getByRole("combobox", { name: "Plant" })).toHaveAttribute("aria-invalid", "true");
    expect(screen.getByText("Select the matching plant above.")).toBeInTheDocument();
    expect(screen.getByRole("textbox", { name: "Quantity" })).toHaveValue("2.75");
    expect(screen.getByRole("button", { name: `Save ${type}` })).toBeDisabled();
    expect(mocks.submit).not.toHaveBeenCalled();
    fireEvent.change(screen.getByRole("textbox", { name: "Quantity" }), { target: { value: "3.5" } });
    fireEvent.change(screen.getByRole("textbox", { name: "Vendor Code" }), { target: { value: "EDITED-VENDOR" } });
    act(() => setUserScope({ userId: "test-user", ready: true, role: { id: "admin", name: "Admin", is_master: true }, plant: { id: "p2008", code: "2008", name: "Other Plant" } }));
    expect(screen.getByRole("button", { name: `Save ${type}` })).toBeDisabled();
    expect(screen.getByRole("textbox", { name: "Quantity" })).toHaveValue("3.5");
    act(() => setUserScope({ userId: "test-user", ready: true, role: { id: "admin", name: "Admin", is_master: true }, plant: { id: "p2007", code: "2007", name: "Invoice Plant" } }));
    expect(screen.getByRole("textbox", { name: "Quantity" })).toHaveValue("3.5");
    expect(screen.getByRole("textbox", { name: "Vendor Code" })).toHaveValue("EDITED-VENDOR");
    expect(screen.getByRole("link", { name: "Open original.pdf in new tab" })).toHaveAttribute('href', 'blob:original');
    expect(URL.revokeObjectURL).not.toHaveBeenCalled();
    expect(screen.queryByRole("region", { name: "Plant validation" })).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: `Save ${type}` })).not.toBeDisabled();
    expect(screen.getByRole("combobox", { name: "Plant" })).toHaveAttribute("aria-invalid", "false");
    expect(mocks.submit).not.toHaveBeenCalled();
  });
  it("matching a plant does not restore revoked creation permission", async () => {
    setUserScope({ userId: "test-user", ready: true, role: { id: "admin", name: "Admin", is_master: true }, plant: { id: "p1000", code: "1000", name: "Main" } });
    mount("/dmr/new", { ocr: { ...extracted, header: { ...extracted.header, po_number: "" } } });
    await waitFor(() => expect(screen.getByRole("textbox", { name: "Quantity" })).toHaveValue("2.75"));
    mocks.allowed = false;
    act(() => setUserScope({ userId: "test-user", ready: true, role: { id: "admin", name: "Admin", is_master: true }, plant: { id: "p1000", code: "1000", name: "Main" } }));
    expect(screen.getByRole("button", { name: "Save DMR" })).toBeDisabled();
    expect(screen.getByRole("textbox", { name: "Quantity" })).toHaveValue("2.75");
    fireEvent.click(screen.getByRole("button", { name: "Save DMR" }));
    expect(mocks.submit).not.toHaveBeenCalled();
  });
  it("keeps mixed header/item plants blocked even when both workspace plants are selected", async () => {
    setUserScope({ userId: "test-user", ready: true, role: { id: "admin", name: "Admin", is_master: true }, plant: null, plants: [{ id: "p1000", code: "1000", name: "Main" }, { id: "p2007", code: "2007", name: "Invoice" }] });
    mount("/dmr/new", { ocr: { ...extracted, header: { ...extracted.header, po_number: "" }, items: [{ ...extracted.items[0], Plant: "2007" }] } });
    await waitFor(() => expect(screen.getByText("Header and line items have different plants (1000, 2007). Use one matching plant before saving.")).toBeInTheDocument());
    expect(screen.getByRole("button", { name: "Save DMR" })).toBeDisabled();
    expect(mocks.submit).not.toHaveBeenCalled();
  });
  it("maps PO Quantity, Open Quantity and Storage Location for repeated materials by code and description", async () => {
    mocks.apis[0].requestItemFields.push(
      { key: "OpenQty", label: "Open Quantity", type: "number" }, { key: "PoQuantity", label: "PO Quantity", type: "number" },
      { key: "MaterialDesc", label: "Material Description", type: "string" }, { key: "StorageLocation", label: "Storage Location", type: "string" });
    const lines = [["10", "13000470", "INTER COMP. TEST MATERIAL", 20], ["20", "13000470", "INTER COMP. TEST MATERIAL", 10],
      ["30", "13000427", "COMPNENT MATERAIL 4 (SUB CON PO)", 5], ["40", "13000471", "INTER COMP. TEST MATERIAL 2.O", 3],
      ["50", "13000471", "INTER COMP. TEST MATERIAL 2.O", 2]].map(([item, material, desc, qty]) => ({ ...sapLine, PoItem: item,
      Material: material, MaterialDesc: desc, OpenQuantity: qty, PoQuantity: qty, StorageLocation: "ST00", Unit: "TON" }));
    mocks.lookup.mockResolvedValue(lines);
    mount("/dmr/new", { ocr: { ...extracted, items: lines.map((line) => ({ Material: line.Material, MaterialDesc: line.MaterialDesc, Quantity: "1", Unit: "MT" })) } });
    const values = (name: string) => screen.getAllByRole("textbox", { name }).map((input) => (input as HTMLInputElement).value);
    await waitFor(() => expect(values("Open Quantity")).toEqual(["20", "10", "5", "3", "2"]), { timeout: 5000 });
    expect(values("PO Quantity")).toEqual(["20", "10", "5", "3", "2"]);
    expect(values("Storage Location")).toEqual(["ST00", "ST00", "ST00", "ST00", "ST00"]);
    expect(values("Quantity")).toEqual(["1", "1", "1", "1", "1"]);
    expect(screen.queryByText(/need a unique PO match/)).not.toBeInTheDocument();
    expect(mocks.submit).not.toHaveBeenCalled();
  });
  it.each(["DMR", "DSR", "DER"])("%s maps INNOVATIVE OEM parts in the SAP description after automatic PO lookup", async (type) => {
    mocks.apis[0].requestItemFields.push(
      { key: "OpenQty", label: "Open Quantity", type: "number" },
      { key: "PoQuantity", label: "PO Quantity", type: "number" },
      { key: "StorageLocation", label: "Storage Location", type: "string" });
    mocks.lookup.mockResolvedValue([{ ...sapLine, Material: "17002782", Materialdesc: "BOWDEN CABLE LH - A4007600204",
      OpenQuantity: 5, PoQuantity: 5, StorageLocation: "ST00", PoItem: "120" }]);
    mount("/dmr/new", { receiptType: type, ocr: { ...extracted, items: [{ materials_code: "A4007600204",
      materials_description: "LU BOWDEN CABLE LH / HANDLE INR", invoice_quantity: 5, invoice_value: 1171.4, uom: "PC" }] } });
    await waitFor(() => expect(screen.getByRole("textbox", { name: "Open Quantity" })).toHaveValue("5"));
    expect(screen.getByRole("textbox", { name: "PO Quantity" })).toHaveValue("5");
    expect(screen.getByRole("textbox", { name: "Storage Location" })).toHaveValue("ST00");
    expect(screen.getByRole("textbox", { name: /^Material$/ })).toHaveValue("17002782");
    expect(screen.queryByText(/need a unique PO match/)).not.toBeInTheDocument();
    expect(mocks.lookup).toHaveBeenCalledTimes(1);
    expect(mocks.submit).not.toHaveBeenCalled();
  });
  it.each(["DMR", "DSR", "DER"])("%s automatically fetches the OCR PO and maps the supplied PO references without replacing invoice quantity", async (type) => {
    mocks.apis[0].requestHeaderFields.push({ key: "vendor_name", label: "Vendor Name", type: "string" });
    mocks.apis[0].requestItemFields.push(
      { key: "OpenQty", label: "Open Quantity", type: "number" },
      { key: "PoQuantity", label: "PO Quantity", type: "number" },
      { key: "GrQuantity", label: "GR Quantity", type: "number" },
      { key: "PurchaseOrderType", label: "Purchase Order Type", type: "string" },
      { key: "MaterialDesc", label: "Material Description", type: "string" },
      { key: "StorageLocation", label: "Storage Location", type: "string" });
    mocks.lookup.mockResolvedValue([{ ...sapLine, vendor_name: "ABC HYDERABAD", VendorGstNo: "36AABCG1234N1ZS", GstNumber: undefined,
      OpenQuantity: 200, PoQuantity: 200, GrQuantity: 0, PurchaseOrderType: "ZP01", MaterialDesc: "PPC CEMEMT BAG (INTER STATE STO)", StorageLocation: "ST00" }]);
    mount("/dmr/new", { receiptType: type, ocr: { ...extracted, header: { ...extracted.header, GstNumber: "" } } });
    await waitFor(() => expect(screen.getByRole("textbox", { name: "Open Quantity" })).toHaveValue("200"), { timeout: 5000 });
    expect(mocks.lookup).toHaveBeenCalledTimes(1);
    expect(mocks.lookup).toHaveBeenCalledWith(po);
    expect(document.querySelector('[data-dmr-field="GstNumber"]')).toHaveValue("36AABCG1234N1ZS");
    expect(document.querySelector('[data-dmr-field="vendor_name"]')).toHaveValue("ABC HYDERABAD");
    expect(screen.getByRole("textbox", { name: "PO Quantity" })).toHaveValue("200");
    expect(screen.getByRole("textbox", { name: "GR Quantity" })).toHaveValue("0");
    expect(screen.getByRole("textbox", { name: "Purchase Order Type" })).toHaveValue("ZP01");
    expect(screen.getByRole("textbox", { name: "Storage Location" })).toHaveValue("ST00");
    expect(screen.getByRole("textbox", { name: "Material Description" })).toHaveValue("PPC CEMEMT BAG (INTER STATE STO)");
    expect(screen.getByRole("textbox", { name: "Unit" })).toHaveValue("EA");
    expect(screen.getByText("Line Items (_Item)")).toBeInTheDocument();
    expect(screen.queryByRole("table", { name: "PO Details" })).not.toBeInTheDocument();
    expect(screen.queryByText("PO Details")).not.toBeInTheDocument();
    expect(screen.getByRole("textbox", { name: "Quantity" })).toHaveValue("2.75");
    fireEvent.change(screen.getByRole("textbox", { name: "Quantity" }), { target: { value: "3" } });
    expect(mocks.lookup).toHaveBeenCalledTimes(1);
    expect(mocks.submit).not.toHaveBeenCalled();
  });
  it.each(["DMR", "DSR", "DER"])("%s fills Vendor GST from the PO VendorGstNo and validates it", async (type) => {
    const response = { ...sapLine, vendor: "1000010", vendor_name: "ABC HYDERABAD", VendorGstNo: "36AABCG1234N1ZS" };
    const { Vendor, GstNumber, ...poResponse } = response;
    mocks.lookup.mockResolvedValue([poResponse]);
    mount("/dmr/new", { receiptType: type });
    fireEvent.change(screen.getByRole("textbox", { name: "PO Number" }), { target: { value: po } });
    await enter();
    const gst = document.querySelector('[data-dmr-field="GstNumber"]');
    if (!gst) throw new Error("Vendor GST field missing");
    expect(gst).toHaveValue("36AABCG1234N1ZS");
    fireEvent.change(screen.getByRole("textbox", { name: "Quantity" }), { target: { value: "2" } });
    fireEvent.change(gst, { target: { value: "WRONG" } });
    fireEvent.click(screen.getByRole("button", { name: `Save ${type}` }));
    expect(mocks.submit).not.toHaveBeenCalled();
    fireEvent.change(gst, { target: { value: "36AABCG1234N1ZS" } });
    fireEvent.click(screen.getByRole("button", { name: `Save ${type}` }));
    await waitFor(() => expect(mocks.submit).toHaveBeenCalledTimes(1));
  });
  it("waits for saved API fields before allowing extraction", () => {
    mocks.apis = []; mount();
    const upload = document.querySelector('input[accept=".pdf,.jpg,.jpeg,.png,.webp"]');
    if (!upload) throw new Error("Upload missing");
    fireEvent.change(upload, { target: { files: [new File(["invoice"], "invoice.pdf", { type: "application/pdf" })] } });
    expect(screen.getByRole("button", { name: "Extract with AI" })).toBeDisabled();
    expect(mocks.invoke).not.toHaveBeenCalled();
  });
  it.each(["DMR", "DSR", "DER"])("%s applies OCR once, retains invoice quantity and sends unchanged SAP keys", async (type) => {
    mount(); await extract(type);
    expect(screen.getByRole("textbox", { name: "PO Number" })).toHaveValue(po);
    expect(screen.getByRole("textbox", { name: "Quantity" })).toHaveValue("2.75");
    expect(document.querySelector('[data-dmr-field="Vendor"]')).toHaveAttribute("data-low-confidence", "true");
    await enter();
    expect(mocks.lookup).toHaveBeenCalledWith(po);
    expect(screen.getByRole("textbox", { name: "Quantity" })).toHaveValue("2.75");
    fireEvent.click(screen.getByRole("button", { name: `Save ${type}` }));
    await waitFor(() => expect(mocks.submit).toHaveBeenCalledTimes(1));
    expect(mocks.submit.mock.calls[0][0]).toEqual({ Plant: "1000", Vendor: "V1", VendorGstNo: "GST1", EntryType: "IN", GrossWeight: 0, ...(type === "DMR" ? { TareWeight: 0 } : {}), NetWeight: 0, TotalInvoiceValue: 125, TotalAmount: 125, _Item: [{ Material: "M1", Quantity: 2.75, Unit: "EA", Plant: "1000", OpenQty: 10, PoItem: "10", PoNumber: po, StorageLocation: "" }] });
    expect(mocks.invoke.mock.calls[0][0]).toBe("ocr-invoice");
    expect(mocks.invoke.mock.calls[0][1].body).not.toHaveProperty("receiptType");
  });
  it.each(["DMR", "DSR", "DER"])("%s blocks vendor/GST mismatches and excess, then saves corrected values", async (type) => {
    mount(); await extract(type); await enter();
    const vendor = document.querySelector('[data-dmr-field="Vendor"]');
    const gst = document.querySelector('[data-dmr-field="GstNumber"]');
    if (!vendor || !gst) throw new Error("Header controls missing");
    fireEvent.change(vendor, { target: { value: "V2" } });
    fireEvent.click(screen.getByRole("button", { name: `Save ${type}` })); expect(mocks.submit).not.toHaveBeenCalled();
    fireEvent.change(vendor, { target: { value: "V1" } });
    expect(vendor).not.toHaveAttribute("data-low-confidence");
    fireEvent.change(gst, { target: { value: "GST2" } });
    fireEvent.click(screen.getByRole("button", { name: `Save ${type}` })); expect(mocks.submit).not.toHaveBeenCalled();
    fireEvent.change(gst, { target: { value: "GST1" } });
    fireEvent.change(screen.getByRole("textbox", { name: "Quantity" }), { target: { value: "10.01" } });
    fireEvent.click(screen.getByRole("button", { name: `Save ${type}` })); expect(mocks.submit).not.toHaveBeenCalled();
    fireEvent.change(screen.getByRole("textbox", { name: "Quantity" }), { target: { value: "10" } });
    fireEvent.click(screen.getByRole("button", { name: `Save ${type}` }));
    await waitFor(() => expect(mocks.submit).toHaveBeenCalledTimes(1));
  });
  it("allows unverified vendor/GST without inventing SAP values", async () => {
    const { Vendor, GstNumber, ...without } = sapLine; mocks.lookup.mockResolvedValue([without]);
    mount(); await extract("DER"); await enter();
    fireEvent.click(screen.getByRole("button", { name: "Save DER" }));
    await waitFor(() => expect(mocks.submit).toHaveBeenCalledTimes(1));
    expect(mocks.submit.mock.calls[0][0].Vendor).toBe("V1");
  });
  it("preserves configured-field create requests without validation metadata", async () => {
    mocks.apis[0].endpoint = "/configured/create";
    mocks.apis[0].requestHeaderFields!.push({ key: "TotalInvoiceValue", label: "Total Invoice Value", type: "number" }, { key: "TotalAmount", label: "Total Amount", type: "number" });
    mount(); await extract("DSR"); await enter();
    fireEvent.click(screen.getByRole("button", { name: "Save DSR" }));
    await waitFor(() => expect(mocks.submit).toHaveBeenCalledTimes(1));
    expect(mocks.submit.mock.calls[0][0]).toEqual({ Plant: "1000", Vendor: "V1", GstNumber: "GST1", TotalInvoiceValue: 125, TotalAmount: 125, _Item: [{ Material: "M1", Quantity: 2.75, Unit: "EA" }] });
  });
  it("invalidates pending PO results when the PO changes", async () => {
    let resolve: (lines: typeof sapLine[]) => void = () => {};
    mocks.lookup.mockReturnValue(new Promise((done) => { resolve = done; }));
    mount(); await extract("DSR");
    await waitFor(() => expect(mocks.lookup).toHaveBeenCalledWith(po));
    expect(screen.getByRole("button", { name: "Save DSR" })).toBeDisabled();
    fireEvent.change(screen.getByRole("textbox", { name: "PO Number" }), { target: { value: "OTHER" } });
    await act(async () => { resolve([sapLine]); });
    expect(screen.getByRole("textbox", { name: "Quantity" })).toHaveValue("2.75");
    expect(screen.getByRole("textbox", { name: "PO Number" })).toHaveValue("OTHER");
  });
  it("discards extracted values and validation on a confirmed receipt switch", async () => {
    mount(); await extract("DSR"); await enter();
    fireEvent.click(screen.getByRole("radio", { name: /^DER / }));
    await waitFor(() => expect(screen.getByRole("button", { name: "Save DER" })).toBeInTheDocument());
    expect(screen.getByRole("textbox", { name: "Quantity" })).toHaveValue("0");
    expect(screen.getByRole("textbox", { name: "PO Number" })).toHaveValue("");
  });
  it("does not allow switching while OCR extraction is pending", async () => {
    let resolve: (data: unknown) => void = () => {};
    mocks.invoke.mockReturnValue(new Promise((done) => { resolve = done; }));
    mount();
    const upload = document.querySelector('input[accept=".pdf,.jpg,.jpeg,.png,.webp"]');
    if (!upload) throw new Error("Upload missing");
    fireEvent.change(upload, { target: { files: [new File(["invoice"], "invoice.pdf", { type: "application/pdf" })] } });
    fireEvent.click(screen.getByRole("button", { name: "Extract with AI" }));
    expect(screen.getByRole("radio", { name: /^DER / })).toBeDisabled();
    await waitFor(() => expect(mocks.invoke).toHaveBeenCalled());
    await act(async () => { resolve({ data: extracted, error: null }); });
    expect(screen.getByRole("button", { name: "Save DMR" })).toBeInTheDocument();
  });
  it("keeps network errors separate from a missing PO", async () => {
    mocks.lookup.mockRejectedValue(new Error("Network failed"));
    mount(); await extract("DMR"); await enter();
    expect(screen.queryByText("PO Number not found")).not.toBeInTheDocument();
  });
});

describe("OCR document total save", () => {
  it.each(["DMR", "DSR", "DER"])("%s retains captured header total through automatic PO enrichment and saves it", async type => {
    mount(); await extract(type);
    await waitFor(() => expect(screen.getByRole("textbox", { name: "Unit" })).toHaveValue("EA"));
    expect(screen.getByRole("textbox", { name: "Total Invoice Value" })).toHaveValue("₹125.00");
    expect(screen.queryByRole("button", { name: "Add Total Invoice Value manually" })).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: `Save ${type}` }));
    await waitFor(() => expect(mocks.submit).toHaveBeenCalledTimes(1));
    expect(mocks.submit.mock.calls[0][0]).toMatchObject({ TotalInvoiceValue: 125, TotalAmount: 125 });
    expect(mocks.submit.mock.calls[0][0]._Item[0]).not.toHaveProperty("InvoiceValue");
    expect(mocks.invoke.mock.calls[0][1].body.headerFields).toEqual(expect.arrayContaining([expect.objectContaining({ key: "TotalInvoiceValue" })]));
  });
  it("blocks missing capture until the edit icon confirms a manual value", async () => {
    const { TotalInvoiceValue, TotalAmount, ...header } = extracted.header;
    mocks.invoke.mockResolvedValue({ data: { ...extracted, header }, error: null });
    mount(); await extract("DMR"); await enter();
    expect(screen.queryByLabelText("Enter Total Invoice Value")).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Save DMR" }));
    expect(mocks.submit).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button", { name: "Add Total Invoice Value manually" }));
    fireEvent.change(screen.getByLabelText("Enter Total Invoice Value"), { target: { value: "162183.01" } });
    fireEvent.click(screen.getByRole("button", { name: "Confirm invoice value" }));
    fireEvent.click(screen.getByRole("button", { name: "Save DMR" }));
    await waitFor(() => expect(mocks.submit).toHaveBeenCalledTimes(1));
    expect(mocks.submit.mock.calls[0][0]).toMatchObject({ TotalInvoiceValue: 162183.01, TotalAmount: 162183.01 });
  });
  it("does not silently drop an OCR total for a custom API without writable totals", async () => {
    mocks.apis[0].endpoint = "/configured/create";
    mount(); await extract("DMR"); await enter();
    fireEvent.click(screen.getByRole("button", { name: "Save DMR" }));
    await waitFor(() => expect(mocks.toastError).toHaveBeenCalledWith("Configure writable Total Invoice Value and Total Amount fields for this Create DMR API before saving the captured total."));
    expect(mocks.submit).not.toHaveBeenCalled();
  });
});
