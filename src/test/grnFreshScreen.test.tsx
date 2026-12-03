import { act, cleanup, fireEvent, render, renderHook, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import GRNCreate from "@/pages/GRNCreate";
import { useGrnPoSearch } from "@/hooks/useGrnPoSearch";

const mocks = vi.hoisted(() => ({ post: vi.fn(), refresh: vi.fn(), success: vi.fn(), confirm: vi.fn(), read: vi.fn(), error: vi.fn(), proxyError: null as null | { message: string } }));
const dmrApi = { name: "Get DMR List", endpoint: "/GateHeader", rowKey: "gate_id", status: "Active" };
const postApi = { name: "Post Mat Doc Against DMR", endpoint: "GateHeader('{gate_id}')/postGoodsReceipt", status: "Active", requestPayloadSource: "configured", requestPayloadJson: '{"PostingDate":"2026-12-01","StorageLocations":"10:ST00"}' };
const gate = { gate_id: "2008260015", gate_status: "NEW", po_number: "4700000181", vendor_name: "Supplier", _Item: [{ item_no: "10", quantity: "7", accepted_quantity: "7", material: "MAT1", unit: "EA", storage_location: "ST00" }] };
vi.mock("@/lib/sapApisStore", () => ({ getSapApis: () => [] }));
vi.mock("@/hooks/useGateApis", () => ({ useGateApis: () => ({ selectedApi: dmrApi, apis: [dmrApi, postApi] }) }));
vi.mock("@/hooks/useSapProxy", () => ({ useSapProxy: () => ({ rows: [gate], loading: false, error: mocks.proxyError, refresh: mocks.refresh }) }));
vi.mock("@/hooks/useSapGrnPost", () => ({ useSapGrnPost: () => ({ post: mocks.post, loading: false }) }));
vi.mock("@/lib/sapApiSchemas", () => ({ buildSchemaFromApi: () => ({ childKey: "_Item" }), sortNewestFirst: (rows: unknown[]) => rows }));
vi.mock("@/lib/sapConfiguredRead", () => ({ readSapConfigured: mocks.read }));
vi.mock("@/lib/alerts", () => ({ alertSuccess: mocks.success, alertError: mocks.error, confirmAction: mocks.confirm }));
vi.mock("@/components/GrnReceiptPreview", () => ({ GrnReceiptPreview: ({ receipt, onClose }: { receipt: { fields: { gate: string }; items: { acceptedQty: string }[] }; onClose: () => void }) => <div role="dialog" aria-label="Receipt"><span>{receipt.fields.gate}</span><span>{receipt.items[0].acceptedQty}</span><button onClick={onClose}>Close receipt</button></div> }));
beforeEach(() => {
  vi.clearAllMocks(); mocks.proxyError = null;
  mocks.post.mockResolvedValue({ ok: true, documents: [{ material_doc: "5000001234", material_doc_year: "2026" }] });
  mocks.confirm.mockResolvedValue(true); mocks.success.mockResolvedValue(undefined);
  vi.spyOn(window, "scrollTo").mockImplementation(() => {});
});
afterEach(() => { cleanup(); vi.restoreAllMocks(); });
function populate() {
  fireEvent.change(screen.getByRole("textbox", { name: "Gate ID" }), { target: { value: "2008260015" } });
  fireEvent.keyDown(screen.getByRole("textbox", { name: "Gate ID" }), { key: "Enter" });
  fireEvent.change(screen.getAllByRole("combobox")[0], { target: { value: "A01 Goods Receipt" } });
  fireEvent.mouseDown(screen.getByRole("tab", { name: "Vendor" }), { button: 0, ctrlKey: false });
  fireEvent.mouseDown(screen.getByRole("tab", { name: "Quantity" }), { button: 0, ctrlKey: false });
}
describe("fresh GRN after successful posting", () => {
  it("clears immediately before success dismissal, resets tabs/scroll, refreshes once and keeps receipt snapshot", async () => {
    let dismiss: () => void = () => {};
    mocks.success.mockImplementationOnce(() => new Promise<void>((resolve) => { dismiss = resolve; }));
    const { container, rerender } = render(<GRNCreate />); populate();
    const scroller = container.querySelector('table')?.parentElement;
    if (!scroller) throw new Error("Missing item scroller");
    scroller.scrollLeft = 800;
    fireEvent.click(screen.getByRole("button", { name: "Post" }));
    await waitFor(() => expect(mocks.success).toHaveBeenCalledTimes(1));
    expect(screen.getByRole("textbox", { name: "Gate ID" })).toHaveValue("");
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
    expect(screen.getByRole("textbox", { name: "Gate ID" })).toHaveValue("");
    expect(mocks.post).toHaveBeenCalledTimes(1);
  });
  it.each(["rejection", "No"])("preserves edits and tabs on %s without refreshing", async (outcome) => {
    if (outcome === "rejection") mocks.post.mockResolvedValue({ ok: false, error: "SAP rejected" });
    else mocks.confirm.mockResolvedValue(false);
    render(<GRNCreate />); populate();
    fireEvent.click(screen.getByRole("button", { name: "Post" }));
    await waitFor(() => expect(mocks.confirm).toHaveBeenCalled());
    if (outcome === "rejection") await waitFor(() => expect(mocks.error).toHaveBeenCalled());
    expect(screen.getByRole("textbox", { name: "Gate ID" })).toHaveValue("2008260015");
    expect(screen.getByRole("textbox", { name: "PO Number" })).toHaveValue("4700000181");
    expect(screen.getByRole("textbox", { name: "Qty in UnE for line 1" })).toHaveValue("7");
    expect(screen.getByRole("tab", { name: "Vendor" })).toHaveAttribute("aria-selected", "true");
    expect(screen.getByRole("tab", { name: "Quantity" })).toHaveAttribute("aria-selected", "true");
    expect(mocks.refresh).not.toHaveBeenCalled();
  });
  it("ignores a PO search completing after reset", async () => {
    let finish: (rows: unknown[]) => void = () => {};
    mocks.read.mockImplementationOnce(() => new Promise((resolve) => { finish = resolve; }));
    const { result } = renderHook(() => useGrnPoSearch({ ...dmrApi, method: "GET" } as Parameters<typeof useGrnPoSearch>[0]));
    let pending: Promise<void> = Promise.resolve();
    act(() => { pending = result.current.search("4700000181"); });
    act(() => result.current.reset());
    await act(async () => { finish([gate]); await pending; });
    expect(result.current.active).toBe(false);
    expect(result.current.ids).toEqual([]);
  });
});
