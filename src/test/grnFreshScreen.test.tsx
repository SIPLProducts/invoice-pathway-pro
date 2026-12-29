import { act, cleanup, fireEvent, render, renderHook, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import GRNCreate from "@/pages/GRNCreate";
import { useGrnPoSearch } from "@/hooks/useGrnPoSearch";

const mocks = vi.hoisted(() => ({ proxy: vi.fn(), post: vi.fn(), prepare: vi.fn(), refresh: vi.fn(), success: vi.fn(), confirm: vi.fn(), read: vi.fn(), error: vi.fn(), proxyError: null as null | { message: string } }));
const dmrApi = { name: "Get DMR List", endpoint: "/sap/service/GateHeader", rowKey: "gate_id", status: "Active" };
const postApi = { method: "POST", name: "Post Mat Doc Against DMR", endpoint: "GateHeader('{gate_id}')/postGoodsReceipt", status: "Active", requestPayloadSource: "configured", requestPayloadJson: '{"PostingDate":"2026-12-01","StorageLocations":"10:ST00"}' };
const cancelApi = { method: "POST", name: "Cancel Mat Doc Against DMR", endpoint: "GateHeader('{gate_id}')/cancelGoodsReceipt", status: "Active" };
const poApi = { name: "Get GRN Gate IDs By PO Number", endpoint: "/sap/service/Items?$filter=PoNumber eq '{po_number}'", method: "GET", rowKey: "GateId", status: "Active" };
const gate = { received_date: "2026-12-02", gate_id: "2008260015", gate_status: "NEW", po_number: "4700000181", vendor_name: "Supplier", _Item: [{ item_no: "10", quantity: "7", accepted_quantity: "7", material: "MAT1", unit: "EA", storage_location: "ST00" }] };
vi.mock("@/lib/sapApisStore", () => ({ getSapApis: () => [] }));
vi.mock("@/hooks/useGateApis", () => ({ useGateApis: () => ({ selectedApi: dmrApi, apis: [dmrApi, postApi, cancelApi, poApi] }) }));
vi.mock("@/hooks/useSapProxy", () => ({ useSapProxy: (...args: unknown[]) => { mocks.proxy(...args); return { rows: [gate], loading: false, error: mocks.proxyError, refresh: mocks.refresh }; } }));
vi.mock("@/hooks/useSapGrnPost", () => ({ useSapGrnPost: () => ({ post: mocks.post, prepare: mocks.prepare, loading: false }) }));
vi.mock("@/lib/sapApiSchemas", () => ({ buildSchemaFromApi: () => ({ childKey: "_Item" }), sortNewestFirst: (rows: unknown[]) => rows }));
vi.mock("@/lib/sapConfiguredRead", () => ({ readSapScoped: mocks.read }));
vi.mock("@/lib/alerts", () => ({ alertSuccess: mocks.success, alertError: mocks.error, confirmAction: mocks.confirm }));
vi.mock('@/lib/receiptHistory', () => ({ recordReceiptEvent: vi.fn().mockResolvedValue(true) }));
vi.mock("@/components/GrnReceiptPreview", () => ({ GrnReceiptPreview: ({ receipt, onClose }: { receipt: { fields: { gate: string }; items: { acceptedQty: string }[] }; onClose: () => void }) => <div role="dialog" aria-label="Receipt"><span>{receipt.fields.gate}</span><span>{receipt.items[0].acceptedQty}</span><button onClick={onClose}>Close receipt</button></div> }));
beforeEach(() => {
  vi.clearAllMocks(); mocks.proxyError = null;
  vi.useFakeTimers({ toFake: ["Date"] }); vi.setSystemTime(new Date(2026, 11, 7, 13, 17));
  postApi.requestPayloadSource = "configured";
  mocks.post.mockResolvedValue({ ok: true, documents: [{ material_doc: "5000001234", material_doc_year: "2026" }] });
  mocks.prepare.mockResolvedValue({ ok: true, prepared: true });
  mocks.confirm.mockResolvedValue(true); mocks.success.mockResolvedValue(undefined);
  mocks.read.mockResolvedValue([gate]);
  vi.spyOn(window, "scrollTo").mockImplementation(() => {});
});
afterEach(() => { window.history.replaceState({}, "", "/"); cleanup(); vi.restoreAllMocks(); vi.useRealTimers(); });
async function populate() {
  fireEvent.click(screen.getByRole("checkbox", { name: "Full item details" }));
  fireEvent.change(screen.getByRole("textbox", { name: "DMR No" }), { target: { value: "2008260015" } });
  fireEvent.keyDown(screen.getByRole("textbox", { name: "DMR No" }), { key: "Enter" });
  await waitFor(() => expect(screen.getByRole("textbox", { name: "Qty in UnE for line 1" })).toHaveValue("7"));
  fireEvent.change(screen.getAllByRole("combobox")[0], { target: { value: "A01 Goods Receipt" } });
  fireEvent.mouseDown(screen.getByRole("tab", { name: "Vendor" }), { button: 0, ctrlKey: false });
  fireEvent.mouseDown(screen.getByRole("tab", { name: "Quantity" }), { button: 0, ctrlKey: false });
}
describe("fresh GRN after successful posting", () => {
  it('opts the DMR picker into complete configured reads without posting or changing PO lookup', () => {
    render(<GRNCreate />);
    expect(mocks.proxy).toHaveBeenCalledWith(dmrApi, { childKey: '_Item' }, true);
    expect(mocks.read).not.toHaveBeenCalled();
    expect(mocks.post).not.toHaveBeenCalled();
    expect(mocks.prepare).not.toHaveBeenCalled();
  });
  it('prepares the exact existing GRN request without posting, resetting or printing', async () => {
    render(<GRNCreate />); await populate();
    fireEvent.click(screen.getByRole('button', { name: 'Prepare posting' }));
    await waitFor(() => expect(mocks.prepare).toHaveBeenCalledExactlyOnceWith('2008260015', { PostingDate: '2026-12-01', StorageLocations: '10:ST00' }));
    expect(mocks.post).not.toHaveBeenCalled(); expect(mocks.refresh).not.toHaveBeenCalled();
    expect(screen.getByRole('textbox', { name: 'DMR No' })).toHaveValue('2008260015');
  });
  it("clears immediately before success dismissal, resets tabs/scroll, refreshes once and keeps receipt snapshot", async () => {
    let dismiss: () => void = () => {};
    mocks.success.mockImplementationOnce(() => new Promise<void>((resolve) => { dismiss = resolve; }));
    const { container, rerender } = render(<GRNCreate />); await populate();
    const scroller = container.querySelector('table')?.parentElement;
    if (!scroller) throw new Error("Missing item scroller");
    scroller.scrollLeft = 800;
    fireEvent.click(screen.getByRole("button", { name: "Post" }));
    await waitFor(() => expect(mocks.success).toHaveBeenCalledTimes(1));
    expect(screen.getByRole("textbox", { name: "DMR No" })).toHaveValue("");
    expect(screen.getByRole("textbox", { name: "PO Number" })).toHaveValue("");
    expect(screen.getByRole("textbox", { name: "Qty in UnE for line 1" })).toHaveValue("");
    expect(screen.getAllByRole("combobox")[0]).toHaveValue("");
    expect(screen.getByRole("tab", { name: "General" })).toHaveAttribute("aria-selected", "true");
    expect(screen.getByRole("tab", { name: "Material" })).toHaveAttribute("aria-selected", "true");
    expect(scroller.scrollLeft).toBe(0);
    expect(window.scrollTo).toHaveBeenCalledWith({ top: 0, left: 0, behavior: "instant" });
    expect(mocks.refresh).toHaveBeenCalledTimes(1);
    mocks.proxyError = { message: "Refresh unavailable" }; rerender(<GRNCreate />);
    expect(screen.getByRole("textbox", { name: "PO Number" })).toHaveValue("");
    await act(async () => dismiss());
    expect(screen.getByRole("dialog", { name: "Receipt" })).toHaveTextContent("2008260015");
    expect(screen.getByRole("dialog", { name: "Receipt" })).toHaveTextContent("7");
    fireEvent.click(screen.getByRole("button", { name: "Close receipt" }));
    expect(screen.getByRole("textbox", { name: "DMR No" })).toHaveValue("");
    expect(mocks.post).toHaveBeenCalledTimes(1);
  });
  it.each(["rejection", "No"])("preserves edits and tabs on %s without refreshing", async (outcome) => {
    if (outcome === "rejection") mocks.post.mockResolvedValue({ ok: false, error: "SAP rejected" });
    else mocks.confirm.mockResolvedValue(false);
    render(<GRNCreate />); await populate();
    fireEvent.click(screen.getByRole("button", { name: "Post" }));
    await waitFor(() => expect(mocks.confirm).toHaveBeenCalled());
    if (outcome === "rejection") await waitFor(() => expect(mocks.error).toHaveBeenCalled());
    expect(screen.getByRole("textbox", { name: "DMR No" })).toHaveValue("2008260015");
    expect(screen.getByRole("textbox", { name: "PO Number" })).toHaveValue("4700000181");
    expect(screen.getByRole("textbox", { name: "Qty in UnE for line 1" })).toHaveValue("7");
    expect(screen.getByRole("tab", { name: "Vendor" })).toHaveAttribute("aria-selected", "true");
    expect(screen.getByRole("tab", { name: "Quantity" })).toHaveAttribute("aria-selected", "true");
    expect(mocks.refresh).not.toHaveBeenCalled();
  });
  it("ignores a PO search completing after reset", async () => {
    let finish: (rows: unknown[]) => void = () => {};
    mocks.read.mockImplementationOnce(() => new Promise((resolve) => { finish = resolve; }));
    const { result } = renderHook(() => useGrnPoSearch(poApi as Parameters<typeof useGrnPoSearch>[0]));
    let pending: ReturnType<typeof result.current.search> = Promise.resolve(undefined);
    act(() => { pending = result.current.search("4700000181"); });
    act(() => result.current.reset());
    await act(async () => { finish([gate]); await pending; });
    expect(result.current.active).toBe(false);
    expect(result.current.ids).toEqual([]);
  });
  it("refreshes All DMR immediately after cancellation, resets the view and never opens a receipt", async () => {
    let dismiss: () => void = () => {};
    mocks.success.mockImplementationOnce(() => new Promise<void>((resolve) => { dismiss = resolve; }));
    const { container, rerender } = render(<GRNCreate />); await populate();
    fireEvent.change(screen.getAllByRole("combobox")[0], { target: { value: "A04 Cancel" } });
    const scroller = container.querySelector("table")?.parentElement;
    if (!scroller) throw new Error("Missing item scroller");
    scroller.scrollLeft = 800;
    fireEvent.click(screen.getByRole("button", { name: "Cancel GRN" }));
    await waitFor(() => expect(mocks.success).toHaveBeenCalled());
    expect(mocks.post).toHaveBeenCalledExactlyOnceWith("2008260015", {});
    expect(mocks.refresh).toHaveBeenCalledTimes(1);
    expect(screen.getByRole("textbox", { name: "DMR No" })).toHaveValue("");
    expect(screen.getByRole("textbox", { name: "PO Number" })).toHaveValue("");
    expect(screen.getByRole("textbox", { name: "Qty in UnE for line 1" })).toHaveValue("");
    expect(screen.getAllByRole("combobox")[0]).toHaveValue("");
    expect(screen.getByRole("tab", { name: "General" })).toHaveAttribute("aria-selected", "true");
    expect(screen.getByRole("tab", { name: "Material" })).toHaveAttribute("aria-selected", "true");
    expect(scroller.scrollLeft).toBe(0);
    expect(window.scrollTo).toHaveBeenCalledWith({ top: 0, left: 0, behavior: "instant" });
    mocks.proxyError = { message: "Refresh unavailable" }; rerender(<GRNCreate />);
    await act(async () => dismiss());
    expect(screen.queryByRole("dialog", { name: "Receipt" })).not.toBeInTheDocument();
    expect(screen.getByRole("textbox", { name: "DMR No" })).toHaveValue("");
    expect(mocks.post).toHaveBeenCalledTimes(1);
  });
  it.each(["rejection", "No"])("preserves cancellation data on %s without refreshing", async (outcome) => {
    if (outcome === "rejection") mocks.post.mockResolvedValue({ ok: false, error: "SAP rejected" });
    else mocks.confirm.mockResolvedValue(false);
    render(<GRNCreate />); await populate();
    fireEvent.change(screen.getAllByRole("combobox")[0], { target: { value: "A04 Cancel" } });
    fireEvent.click(screen.getByRole("button", { name: "Cancel GRN" }));
    await waitFor(() => expect(mocks.confirm).toHaveBeenCalled());
    if (outcome === "rejection") await waitFor(() => expect(mocks.error).toHaveBeenCalled());
    else expect(mocks.post).not.toHaveBeenCalled();
    expect(screen.getByRole("textbox", { name: "DMR No" })).toHaveValue("2008260015");
    expect(screen.getByRole("textbox", { name: "PO Number" })).toHaveValue("4700000181");
    expect(screen.getByRole("textbox", { name: "Qty in UnE for line 1" })).toHaveValue("7");
    expect(screen.getAllByRole("combobox")[0]).toHaveValue("A04 Cancel");
    expect(screen.getByRole("tab", { name: "Vendor" })).toHaveAttribute("aria-selected", "true");
    expect(screen.getByRole("tab", { name: "Quantity" })).toHaveAttribute("aria-selected", "true");
    expect(mocks.refresh).not.toHaveBeenCalled();
  });
});

describe("GRN automatic single-Gate selection", () => {
  const matching = { ...gate, po_number: "410000810", vendor: "V810" };
  it.each(["button", "Enter"])("auto-selects one distinct Gate for PO 410000810 using %s and fills expanded data", async (trigger) => {
    mocks.read.mockResolvedValueOnce([{ GateId: gate.gate_id }, { GateId: gate.gate_id }]).mockResolvedValueOnce([matching]);
    render(<GRNCreate />);
    fireEvent.change(screen.getAllByRole("combobox")[0], { target: { value: "A01 Goods Receipt" } });
    const date = screen.getByLabelText("Posting Date");
    fireEvent.change(screen.getByRole("textbox", { name: "PO Number" }), { target: { value: "410000810" } });
    if (trigger === "button") fireEvent.click(screen.getByRole("button", { name: "Search PO" }));
    else fireEvent.keyDown(screen.getByRole("textbox", { name: "PO Number" }), { key: "Enter" });
    await waitFor(() => expect(screen.getByRole("textbox", { name: "Qty in UnE for line 1" })).toHaveValue("7"));
    expect(screen.getByRole("textbox", { name: "DMR No" })).toHaveValue(gate.gate_id);
    expect(screen.getByRole("textbox", { name: "PO Number" })).toHaveValue("410000810");
    expect(screen.getAllByRole("combobox")[0]).toHaveValue("A01 Goods Receipt");
    expect(date).toHaveValue("2026-12-02");
    expect(decodeURIComponent(mocks.read.mock.calls[0][1])).toContain("PoNumber eq '410000810'");
    expect(new URL(mocks.read.mock.calls[1][1], "https://example.com").searchParams.get("$expand")).toBe("_Item");
    expect(mocks.post).not.toHaveBeenCalled();
  });
  it("keeps multiple Gates unselected until a manual pick", async () => {
    mocks.read.mockResolvedValueOnce([{ GateId: gate.gate_id }, { GateId: "OTHER" }]).mockResolvedValueOnce([matching]);
    render(<GRNCreate />);
    fireEvent.change(screen.getByRole("textbox", { name: "PO Number" }), { target: { value: "410000810" } });
    fireEvent.click(screen.getByRole("button", { name: "Search PO" }));
    await waitFor(() => expect(screen.getByRole("textbox", { name: "DMR No" })).not.toBeDisabled());
    expect(screen.getByRole("textbox", { name: "DMR No" })).toHaveValue("");
    expect(screen.getByRole("textbox", { name: "Qty in UnE for line 1" })).toHaveValue("");
    expect(mocks.read).toHaveBeenCalledTimes(1);
    fireEvent.change(screen.getByRole("textbox", { name: "DMR No" }), { target: { value: gate.gate_id } });
    fireEvent.keyDown(screen.getByRole("textbox", { name: "DMR No" }), { key: "Enter" });
    await waitFor(() => expect(screen.getByRole("textbox", { name: "Qty in UnE for line 1" })).toHaveValue("7"));
    expect(mocks.post).not.toHaveBeenCalled();
  });
  it.each(["empty", "error"])("does not select or retain old Gate data on %s", async (outcome) => {
    render(<GRNCreate />); await populate();
    if (outcome === "empty") mocks.read.mockResolvedValueOnce([]);
    else mocks.read.mockRejectedValueOnce(new Error("SAP unavailable"));
    fireEvent.change(screen.getByRole("textbox", { name: "PO Number" }), { target: { value: "410000810" } });
    fireEvent.click(screen.getByRole("button", { name: "Search PO" }));
    await waitFor(() => expect(screen.getByRole("textbox", { name: "DMR No" })).not.toBeDisabled());
    expect(screen.getByRole("textbox", { name: "DMR No" })).toHaveValue("");
    expect(screen.getByRole("textbox", { name: "Qty in UnE for line 1" })).toHaveValue("");
    expect(mocks.read).toHaveBeenCalledTimes(2);
    expect(mocks.post).not.toHaveBeenCalled();
  });
  it.each(["Clear", "new PO", "Reset"])("does not auto-select a late lookup after %s", async (action) => {
    let finish: (rows: unknown[]) => void = () => {};
    mocks.read.mockImplementationOnce(() => new Promise((resolve) => { finish = resolve; }));
    render(<GRNCreate />);
    fireEvent.change(screen.getByRole("textbox", { name: "PO Number" }), { target: { value: "410000810" } });
    fireEvent.click(screen.getByRole("button", { name: "Search PO" }));
    if (action === "new PO") fireEvent.change(screen.getByRole("textbox", { name: "PO Number" }), { target: { value: "410000811" } });
    else await act(async () => { fireEvent.click(screen.getByRole("button", { name: new RegExp(`^${action}$`) })); });
    await act(async () => { finish([{ GateId: gate.gate_id }]); });
    expect(screen.getByRole("textbox", { name: "DMR No" })).toHaveValue("");
    expect(screen.getByRole("textbox", { name: "Qty in UnE for line 1" })).toHaveValue("");
    expect(mocks.read).toHaveBeenCalledTimes(1);
    expect(mocks.post).not.toHaveBeenCalled();
  });
  it("ignores selected-Gate hydration completing after Clear", async () => {
    let finish: (rows: unknown[]) => void = () => {};
    mocks.read.mockResolvedValueOnce([{ GateId: gate.gate_id }]).mockImplementationOnce(() => new Promise((resolve) => { finish = resolve; }));
    render(<GRNCreate />);
    fireEvent.change(screen.getByRole("textbox", { name: "PO Number" }), { target: { value: "410000810" } });
    fireEvent.click(screen.getByRole("button", { name: "Search PO" }));
    await waitFor(() => expect(mocks.read).toHaveBeenCalledTimes(2));
    fireEvent.click(screen.getByRole("button", { name: /^Clear$/ }));
    await act(async () => { finish([matching]); });
    expect(screen.getByRole("textbox", { name: "DMR No" })).toHaveValue("");
    expect(screen.getByRole("textbox", { name: "PO Number" })).toHaveValue("");
    expect(screen.getByRole("textbox", { name: "Qty in UnE for line 1" })).toHaveValue("");
  });
});


describe("updated screen GRN posting", () => {
  async function fillUpdated() {
    postApi.requestPayloadSource = "screen";
    mocks.read.mockResolvedValue([{ ...gate, _Item: [
      { item_no: "10", quantity: "7", storage_location: "ST00" },
      { item_no: "20", quantity: "30", storage_location: "ST00" },
      { item_no: "30", quantity: "12.5", storage_location: "ST00" },
    ] }]);
    render(<GRNCreate />); await populate();
    fireEvent.mouseDown(screen.getByRole("tab", { name: "General" }), { button: 0, ctrlKey: false });
    fireEvent.change(screen.getByLabelText("Document Date"), { target: { value: "2026-11-28" } });
    fireEvent.change(screen.getByLabelText("Delivery Note"), { target: { value: "INV-2026-0456" } });
    fireEvent.change(screen.getByLabelText("Received By"), { target: { value: "RAMESH" } });
    fireEvent.change(screen.getByLabelText("Qty in UnE for line 1"), { target: { value: "50" } });
    for (let line = 1; line <= 3; line++) fireEvent.change(screen.getByLabelText(`Unloading Point for line ${line}`), { target: { value: line === 3 ? "GATE2" : "GATE1" } });
  }
  it.each(["Post", "Prepare posting"])("%s sends exactly the updated seven-field payload", async command => {
    await fillUpdated();
    fireEvent.click(screen.getByRole("button", { name: command }));
    const target = command === "Post" ? mocks.post : mocks.prepare;
    await waitFor(() => expect(target).toHaveBeenCalledExactlyOnceWith("2008260015", {
      PostingDate: "2026-12-02", DocumentDate: "2026-11-28", DeliveryNote: "INV-2026-0456", ReceivedBy: "RAMESH",
      StorageLocations: "10:ST00,20:ST00,30:ST00", UnloadingPoints: "10:GATE1,20:GATE1,30:GATE2", Quantities: "10:50,20:30,30:12.5",
    }));
    if (command === "Prepare posting") expect(mocks.post).not.toHaveBeenCalled();
  });
  it("Check and Post reject the same missing receiver and zero quantity", async () => {
    await fillUpdated();
    fireEvent.change(screen.getByLabelText("Received By"), { target: { value: "" } });
    fireEvent.change(screen.getByLabelText("Qty in UnE for line 3"), { target: { value: "0" } });
    fireEvent.click(screen.getByRole("button", { name: "Check" }));
    await waitFor(() => expect(mocks.error).toHaveBeenCalled());
    const check = mocks.error.mock.calls[0][1];
    fireEvent.click(screen.getByRole("button", { name: "Post" }));
    await waitFor(() => expect(mocks.error).toHaveBeenCalledTimes(2));
    expect(mocks.error.mock.calls[1][1]).toBe(check);
    expect(check).toContain("Received By is required."); expect(check).toContain("Valid positive Quantity — line 3.");
    expect(mocks.post).not.toHaveBeenCalled(); expect(mocks.prepare).not.toHaveBeenCalled();
    expect(screen.getByLabelText("Received By")).toHaveAttribute("aria-invalid", "true");
  });
  it("checks all rows by default, posts only checked rows and supports check all", async () => {
    await fillUpdated();
    const table = screen.getByRole("table");
    expect(within(table).getByRole("checkbox", { name: "Uncheck all items" })).toBeChecked();
    for (let line = 1; line <= 3; line++) expect(within(table).getByRole("checkbox", { name: `Item OK for line ${line}` })).toBeChecked();
    fireEvent.click(within(table).getByRole("checkbox", { name: "Item OK for line 2" }));
    expect(within(table).getByRole("checkbox", { name: "Check all items" })).toHaveAttribute("data-state", "indeterminate");
    fireEvent.click(screen.getByRole("button", { name: "Post" }));
    await waitFor(() => expect(mocks.post).toHaveBeenCalledExactlyOnceWith("2008260015", expect.objectContaining({
      StorageLocations: "10:ST00,30:ST00", UnloadingPoints: "10:GATE1,30:GATE2", Quantities: "10:50,30:12.5",
    })));
  });
  it("unchecks and rechecks every row from the Item OK header", async () => {
    await fillUpdated();
    const table = screen.getByRole("table");
    fireEvent.click(within(table).getByRole("checkbox", { name: "Uncheck all items" }));
    for (let line = 1; line <= 3; line++) expect(within(table).getByRole("checkbox", { name: `Item OK for line ${line}` })).not.toBeChecked();
    fireEvent.click(within(table).getByRole("checkbox", { name: "Check all items" }));
    for (let line = 1; line <= 3; line++) expect(within(table).getByRole("checkbox", { name: `Item OK for line ${line}` })).toBeChecked();
  });
  it.each(["Check", "Prepare posting", "Post"])("%s blocks when no Item OK row is checked", async (command) => {
    await fillUpdated();
    const table = screen.getByRole("table");
    fireEvent.click(within(table).getByRole("checkbox", { name: "Uncheck all items" }));
    fireEvent.click(screen.getByRole("button", { name: command }));
    await waitFor(() => expect(mocks.error).toHaveBeenCalledWith(command === "Check" ? "Check found issues" : "Posting details required", "Check at least one Item OK row before posting."));
    expect(mocks.post).not.toHaveBeenCalled(); expect(mocks.prepare).not.toHaveBeenCalled();
  });
  it("deletes only the chosen local row and removes the card-header Delete button", async () => {
    await fillUpdated();
    const table = screen.getByRole("table");
    expect(screen.queryByRole("button", { name: "Delete" })).not.toBeInTheDocument();
    fireEvent.click(within(table).getByRole("button", { name: "Delete line 2" }));
    expect(screen.getByRole("heading", { name: /Items/ })).toHaveTextContent("Items (2)");
    expect(within(table).getByRole("textbox", { name: "Qty in UnE for line 2" })).toHaveValue("12.5");
    expect(within(table).queryByRole("textbox", { name: "Qty in UnE for line 3" })).not.toBeInTheDocument();
    expect(mocks.post).not.toHaveBeenCalled(); expect(mocks.prepare).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button", { name: "Post" }));
    await waitFor(() => expect(mocks.post).toHaveBeenCalledExactlyOnceWith("2008260015", expect.objectContaining({
      StorageLocations: "10:ST00,30:ST00", Quantities: "10:50,30:12.5",
    })));
  });
  it("keeps DMR ReceivedDate after midnight while confirmation is open", async () => {
    await fillUpdated();
    mocks.confirm.mockImplementationOnce(async () => { vi.setSystemTime(new Date(2026, 11, 8, 0, 1)); return true; });
    fireEvent.click(screen.getByRole("button", { name: "Post" }));
    await waitFor(() => expect(mocks.post).toHaveBeenCalledWith("2008260015", expect.objectContaining({ PostingDate: "2026-12-02", DocumentDate: "2026-11-28" })));
  });
  it("blocks Check, Prepare and Post when the DMR lacks ReceivedDate", async () => {
    postApi.requestPayloadSource = "screen";
    mocks.read.mockResolvedValue([{ ...gate, received_date: "", GateDate: "2026-12-07", InvoiceDate: "2026-11-28", InvoiceNo: "INV-45", ReceivedBy: "RAMESH", UnloadingLocation: "GATE1" }]);
    render(<GRNCreate />); await populate();
    for (const name of ["Check", "Prepare posting", "Post"]) {
      fireEvent.click(screen.getByRole("button", { name }));
      await waitFor(() => expect(mocks.error.mock.calls.at(-1)?.[1]).toContain("Posting Date is required."));
    }
    expect(mocks.post).not.toHaveBeenCalled(); expect(mocks.prepare).not.toHaveBeenCalled();
  });
  it("blocks Check, Prepare and Post when the DMR lacks its invoice date and number", async () => {
    postApi.requestPayloadSource = "screen";
    mocks.read.mockResolvedValue([{ ...gate, GateDate: "2026-12-07", ReferenceDoc: "OTHER", ReceivedBy: "RAMESH", UnloadingLocation: "GATE1" }]);
    render(<GRNCreate />); await populate();
    for (const name of ["Check", "Prepare posting", "Post"]) {
      fireEvent.click(screen.getByRole("button", { name }));
      await waitFor(() => expect(mocks.error.mock.calls.at(-1)?.[1]).toContain("Document Date is required."));
    }
    expect(mocks.error).toHaveBeenCalledTimes(3);
    expect(mocks.error.mock.calls[2][1]).toContain("Delivery Note is required.");
    expect(mocks.post).not.toHaveBeenCalled(); expect(mocks.prepare).not.toHaveBeenCalled();
  });
});

vi.mock("@/lib/auth", () => ({ useAuth: () => ({ can: () => true, user: {id:"form-test-user"} }) }));

vi.mock("@/lib/grnCancellation", () => ({ verifyGrnCancellation: vi.fn().mockResolvedValue({verified:true}), cancellationMessage: () => ({summary:"Unavailable", details:"Unavailable"}) }));

it('hydrates the navigation receipt once without preparing or posting',async()=>{
 window.history.replaceState({},'', '/grn/new?gate=2008260015');
 render(<GRNCreate/>);
 await waitFor(()=>expect(screen.getByRole('textbox',{name:'Qty in UnE for line 1'})).toHaveValue('7'));
 expect(screen.getByRole('textbox',{name:'DMR No'})).toHaveValue('2008260015');
 expect(mocks.read).toHaveBeenCalledTimes(1);expect(mocks.post).not.toHaveBeenCalled();expect(mocks.prepare).not.toHaveBeenCalled();
});
it('does not hydrate a navigation receipt missing from the scoped read',async()=>{
 window.history.replaceState({},'', '/grn/new?gate=other-plant');
 render(<GRNCreate/>);
 await waitFor(()=>expect(screen.getByRole('textbox',{name:'DMR No'})).toHaveValue(''));
 await waitFor(()=>expect(mocks.read).toHaveBeenCalledTimes(1));
 expect(screen.getByRole('textbox',{name:'Qty in UnE for line 1'})).toHaveValue('');
 expect(mocks.post).not.toHaveBeenCalled();
});
