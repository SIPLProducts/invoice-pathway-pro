import { act, cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import DMRNew from "@/pages/DMRNew";
vi.mock("@/hooks/useDmrAttachment", () => ({ useDmrAttachment: () => ({ file: null, pending: null, error: "", busy: false, select: vi.fn(), prepare: vi.fn() }) }));
import type { SapApi } from "@/lib/sapApisStore";
import { loadDmrDraft, saveDmrDraft } from "@/lib/dmrDraft";

const mocks = vi.hoisted(() => ({ read: vi.fn(), submit: vi.fn(), confirm: vi.fn(), success: vi.fn(), error: vi.fn(), userId: "draft-user", history: vi.fn(), apis: [] as SapApi[] }));
vi.mock("@/lib/auth", () => ({ useAuth: () => ({ can: () => true, user: { id: mocks.userId } }) }));
vi.mock("@/lib/sapConnection", () => ({ useSapConnection: () => ({ updatedAt: "v1", middlewareUrl: "https://middleware.example.test" }) }));
vi.mock("@/lib/sapApisStore", () => ({ GATE_AMOUNT_KEYS: [], useSapApis: () => mocks.apis }));
vi.mock("@/lib/sapConfiguredRead", () => ({ readSapConfigured: mocks.read }));
vi.mock("@/lib/alerts", () => ({ confirmAction: mocks.confirm, alertSuccess: vi.fn(), alertError: vi.fn() }));
vi.mock("sonner", () => ({ toast: { success: mocks.success, error: mocks.error } }));
vi.mock("@/lib/receiptHistory", () => ({ recordReceiptEvent: mocks.history }));
vi.mock("@/hooks/useSapCreate", () => ({ useSapCreate: () => ({ submit: mocks.submit, loading: false, proxyConfigured: true }) }));
vi.mock("@/hooks/useSapPoLookup", () => ({ useSapPoLookup: () => ({ lookup: vi.fn(), reset: vi.fn(), lines: [], loading: false, error: null, notFound: false }) }));

function mount(ocr?: unknown) {
  return render(<MemoryRouter initialEntries={[{ pathname: "/dmr/new", state: ocr ? { ocr } : null }]}><Routes>
    <Route path="/dmr/new" element={<DMRNew />} /><Route path="/dmr/sap-gate-entries" element={<p>Saved receipt list</p>} />
  </Routes></MemoryRouter>);
}
function fill(invoice = "INV-007", plant = "2007", vendor = "001234") {
  fireEvent.change(screen.getByRole("textbox", { name: "Plant" }), { target: { value: plant } });
  fireEvent.change(screen.getByRole("textbox", { name: "Vendor Code" }), { target: { value: vendor } });
  fireEvent.change(screen.getByRole("textbox", { name: "DC/Invoice Number" }), { target: { value: invoice } });
}
const existing = { Plant: "2007", Vendor: "001234", InvoiceNo: "INV-007", GateId: "2007260101" };
const save = () => screen.getByRole("button", { name: "Save DMR" });
beforeEach(() => {
  mocks.history.mockResolvedValue(true);
  localStorage.clear(); mocks.userId = "draft-user";
  mocks.apis = [{ name: "Create DMR", method: "POST", status: "Active", endpoint: "/configured/create", requestHeaderFields: [
    { key: "Plant", label: "Plant", type: "string" }, { key: "Vendor", label: "Vendor Code", type: "string" }, { key: "InvoiceNo", label: "Invoice", type: "string" },
  ], requestItemFields: [] }, { name: "Get DMR List", endpoint: "/sap/example/Headers", method: "GET", status: "Active", responseHeaderFields: [], rowKey: "gate_id" }] as SapApi[];
  mocks.read.mockResolvedValue([]); mocks.submit.mockResolvedValue({ ok: false, error: "Test rejection" }); mocks.confirm.mockResolvedValue(true);
});
afterEach(() => { cleanup(); vi.restoreAllMocks(); vi.clearAllMocks(); });

describe("DMR invoice preflight and drafts", () => {
  it.each(["DMR", "DSR", "DER"] as const)("%s resumes a stale Material EntryType draft and saves IN", async type => {
    mocks.apis[0].requestHeaderFields?.push({ key: "EntryType", label: "Entry Type", type: "string" });
    saveDmrDraft(localStorage, "draft-user", { version: 1, id: "stale-entry-type", apiName: "Create DMR", savedAt: "2026-12-14T10:33:00Z", header: { Plant: "2007", Vendor: "001234", EntryType: "Material", entry_type: "Material", InvoiceNo: "INV-STALE", Remarks: "Preserve note" }, items: [], lowConfidence: [], ocrApplied: true }, type);
    mount();
    if (type !== "DMR") fireEvent.click(screen.getByRole("radio", { name: new RegExp(`^${type} `) }));
    fireEvent.click(screen.getByRole("button", { name: "Resume Draft" }));
    await waitFor(() => expect(screen.getByRole("button", { name: `Save ${type}` })).toBeEnabled());
    fireEvent.click(screen.getByRole("button", { name: `Save ${type}` }));
    await waitFor(() => expect(mocks.submit).toHaveBeenCalledTimes(1));
    expect(mocks.submit.mock.calls[0][0]).toMatchObject({ Plant: "2007", EntryType: "IN", InvoiceNo: "INV-STALE" });
    expect(mocks.submit.mock.calls[0][0]).not.toHaveProperty("entry_type");
  });
  it("retains multiline header Remarks in a draft and submits the resumed value", async () => {
    mocks.apis[0].endpoint = "/sap/example/GateHeader";
    const mounted = mount(); fill("INV-REMARKS");
    fireEvent.change(screen.getByRole("textbox", { name: "Remarks" }), { target: { value: "Checked invoice\nUnload at bay 2" } });
    fireEvent.click(screen.getByRole("button", { name: "Save Draft" }));
    expect(loadDmrDraft(localStorage, "draft-user")?.header.Remarks).toBe("Checked invoice\nUnload at bay 2");
    mounted.unmount(); mount();
    fireEvent.click(screen.getByRole("button", { name: "Resume Draft" }));
    await waitFor(() => expect(save()).toBeEnabled()); fireEvent.click(save());
    await waitFor(() => expect(mocks.submit).toHaveBeenCalledTimes(1));
    expect(mocks.submit.mock.calls[0][0]).toMatchObject({ EntryType: "IN", Remarks: "Checked invoice\nUnload at bay 2" });
  });
  it("disables SAP save for an exact duplicate but allows saving and resuming it as an incomplete draft", async () => {
    mocks.read.mockResolvedValue([existing]);
    const mounted = mount(); fill();
    await waitFor(() => expect(screen.getByRole("textbox", { name: "DC/Invoice Number" })).toHaveAttribute("aria-invalid", "true"));
    expect(save()).toBeDisabled();
    expect(screen.getByRole("alert")).toHaveTextContent("2007260101");
    fireEvent.click(screen.getByRole("button", { name: "Save Draft" }));
    expect(loadDmrDraft(localStorage, "draft-user")?.header.InvoiceNo).toBe("INV-007");
    expect(mocks.submit).not.toHaveBeenCalled();
    mounted.unmount(); mount();
    fireEvent.click(screen.getByRole("button", { name: "Resume Draft" }));
    await waitFor(() => expect(screen.getByRole("textbox", { name: "DC/Invoice Number" })).toHaveValue("INV-007"));
    await waitFor(() => expect(save()).toBeDisabled());
  });
  it("allows changed plant/vendor combinations and blocks failed reads", async () => {
    mocks.read.mockResolvedValue([existing]); mount(); fill("INV-007", "2008");
    await waitFor(() => expect(save()).toBeEnabled());
    fill("INV-007", "2007", "001235");
    expect(save()).toBeDisabled();
    await waitFor(() => expect(save()).toBeEnabled());
    mocks.read.mockRejectedValue(new Error("SAP unavailable")); fill("INV-008");
    await waitFor(() => expect(screen.getByRole("alert")).toHaveTextContent("SAP unavailable"));
    expect(save()).toBeDisabled(); expect(mocks.submit).not.toHaveBeenCalled();
  });
  it("rechecks immediately before save and blocks a newly appearing duplicate", async () => {
    mount(); fill(); await waitFor(() => expect(save()).toBeEnabled());
    mocks.read.mockResolvedValueOnce([existing]); fireEvent.click(save());
    await waitFor(() => expect(screen.getByRole("textbox", { name: "DC/Invoice Number" })).toHaveAttribute("aria-invalid", "true"));
    expect(mocks.read).toHaveBeenCalledTimes(2); expect(mocks.submit).not.toHaveBeenCalled();
  });
  it("ignores a stale read after the invoice changes", async () => {
    let finish: ((rows: unknown[]) => void) | undefined;
    mocks.read.mockImplementationOnce(() => new Promise((resolve) => { finish = resolve; }));
    mount(); fill(); await waitFor(() => expect(mocks.read).toHaveBeenCalledTimes(1));
    fill("INV-008"); await waitFor(() => expect(save()).toBeEnabled());
    await act(async () => { finish?.([existing]); });
    expect(save()).toBeEnabled(); expect(screen.getByRole("textbox", { name: "DC/Invoice Number" })).toHaveValue("INV-008");
  });
  it("blocks changed fields and repeated clicks during final preflight", async () => {
    mount(); fill(); await waitFor(() => expect(save()).toBeEnabled());
    let finish: ((rows: unknown[]) => void) | undefined;
    mocks.read.mockImplementationOnce(() => new Promise((resolve) => { finish = resolve; }));
    fireEvent.click(save());
    fireEvent.click(screen.getByRole("button", { name: "Checking…" }));
    fill("INV-009");
    await act(async () => { finish?.([]); });
    expect(mocks.submit).not.toHaveBeenCalled();
    expect(mocks.read).toHaveBeenCalledTimes(2);
  });
  it("checks OCR-prefilled invoice combinations", async () => {
    mocks.read.mockResolvedValue([existing]);
    mount({ header: { Plant: "2007", Vendor: "001234", InvoiceNo: "INV-007" }, items: [] });
    await waitFor(() => expect(screen.getByRole("alert")).toHaveTextContent("Invalid invoice number"));
    expect(save()).toBeDisabled(); expect(mocks.submit).not.toHaveBeenCalled();
  });
  it("sends only one SAP create when Save is clicked twice during an unchanged final check", async () => {
    mount(); fill(); await waitFor(() => expect(save()).toBeEnabled());
    let finish: ((rows: unknown[]) => void) | undefined;
    mocks.read.mockImplementationOnce(() => new Promise((resolve) => { finish = resolve; }));
    const button = save(); fireEvent.click(button); fireEvent.click(button);
    await act(async () => { finish?.([]); });
    await waitFor(() => expect(mocks.submit).toHaveBeenCalledTimes(1));
    expect(mocks.read).toHaveBeenCalledTimes(2);
  });
  it("stops the final save if a non-invoice form field changes while checking", async () => {
    mount(); fill(); await waitFor(() => expect(save()).toBeEnabled());
    let finish: ((rows: unknown[]) => void) | undefined;
    mocks.read.mockImplementationOnce(() => new Promise((resolve) => { finish = resolve; }));
    fireEvent.click(save());
    fireEvent.change(screen.getByRole("textbox", { name: "Driver Name" }), { target: { value: "Changed driver" } });
    await act(async () => { finish?.([]); });
    expect(mocks.submit).not.toHaveBeenCalled();
    expect(mocks.error).toHaveBeenCalledWith("Entries changed during the invoice check. Review them and save again.");
  });
  it("preserves a draft on failed SAP save and cleans it only after success", async () => {
    mount(); fill("INV-008"); fireEvent.click(screen.getByRole("button", { name: "Save Draft" }));
    await waitFor(() => expect(save()).toBeEnabled()); fireEvent.click(save());
    await waitFor(() => expect(mocks.submit).toHaveBeenCalledTimes(1));
    expect(loadDmrDraft(localStorage, "draft-user")).not.toBeNull();
    await waitFor(() => expect(save()).toBeEnabled());
    mocks.submit.mockResolvedValue({ ok: true, data: { GateId: "TEST-DRAFT-1" } }); fireEvent.click(save());
    await screen.findByText("Saved receipt list");
    expect(loadDmrDraft(localStorage, "draft-user")).toBeNull();
    expect(mocks.submit.mock.calls[1]?.[0]).toEqual({ Plant: "2007", Vendor: "001234", InvoiceNo: "INV-008" });
  });
  it("confirms draft replacement and deletion without SAP writes", async () => {
    mount(); fill("INV-008"); fireEvent.click(screen.getByRole("button", { name: "Save Draft" })); fill("INV-009");
    mocks.confirm.mockResolvedValueOnce(false); fireEvent.click(screen.getByRole("button", { name: "Resume Draft" }));
    await waitFor(() => expect(mocks.confirm).toHaveBeenCalled());
    expect(screen.getByRole("textbox", { name: "DC/Invoice Number" })).toHaveValue("INV-009");
    fireEvent.click(screen.getByRole("button", { name: "Delete Draft" }));
    await waitFor(() => expect(loadDmrDraft(localStorage, "draft-user")).toBeNull());
    expect(mocks.submit).not.toHaveBeenCalled();
  });
  it("reports browser storage failures without falsely confirming a saved draft", () => {
    mount(); vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => { throw new Error("Quota exceeded"); });
    fireEvent.click(screen.getByRole("button", { name: "Save Draft" }));
    expect(mocks.error).toHaveBeenCalledWith("Draft could not be saved. Check that browser storage is available.");
    expect(mocks.success).not.toHaveBeenCalled(); expect(mocks.submit).not.toHaveBeenCalled();
  });
});