import { act, cleanup, fireEvent, render, renderHook, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import SESCreate from "@/pages/SESCreate";
import { useSesGateSelection } from "@/hooks/useSesGateSelection";

const { read, poApi, dmrApi } = vi.hoisted(() => ({
  read: vi.fn(),
  poApi: { name: "Get GRN Gate IDs By PO Number", method: "GET", status: "Active", endpoint: "/sap/configured/GateItem?$filter=PoNumber eq '{po_number}'", rowKey: "GateId" },
  dmrApi: { name: "Get DMR List", method: "GET", status: "Active", endpoint: "/sap/configured/GateHeader", rowKey: "GateId" },
}));
vi.mock("@/hooks/useGateApis", () => ({ useGateApis: () => ({ apis: [poApi, dmrApi], selectedApi: dmrApi }) }));
vi.mock("@/lib/sapConfiguredRead", () => ({ readSapConfigured: read }));
vi.mock("@/lib/sapApisStore", () => ({ getSapApis: () => [] }));

beforeEach(() => {
  read.mockImplementation(async (api) => api === poApi
    ? [{ GateId: "2008260015" }, { GateId: "2008260015" }, { GateId: "2008260016" }]
    : [{ GateId: "2008260015", GateStatus: "SES POSTED", _Item: [{ Quantity: "999" }] }]);
});
afterEach(() => { cleanup(); vi.clearAllMocks(); });

describe("Service Entry read-only PO/Gate context", () => {
  it("searches the exact PO and clears only PO/Gate context while preserving other filters and sheet items", async () => {
    render(<SESCreate />);
    fireEvent.change(screen.getByRole("textbox", { name: "Supplier" }), { target: { value: "ABC" } });
    fireEvent.change(screen.getByRole("textbox", { name: "PO Number" }), { target: { value: "00410000750" } });
    fireEvent.click(screen.getByRole("button", { name: "Search PO" }));
    await waitFor(() => expect(read).toHaveBeenCalledWith(poApi, "/sap/configured/GateItem?$filter=PoNumber%20eq%20'00410000750'", expect.any(AbortSignal)));
    fireEvent.focus(screen.getByRole("textbox", { name: "Gate ID" }));
    fireEvent.click(await screen.findByRole("button", { name: "2008260015" }));
    await screen.findByText("SES POSTED");
    fireEvent.click(within(screen.getByRole("complementary", { name: "Selection" })).getByRole("button", { name: "Clear" }));
    expect(screen.getByRole("textbox", { name: "PO Number" })).toHaveValue("");
    expect(screen.getByRole("textbox", { name: "Supplier" })).toHaveValue("ABC");
    fireEvent.click(screen.getByRole("cell", { name: /^172$/ }));
    expect(screen.getByRole("textbox", { name: "Reference Purchase Order *" })).toHaveValue("470000181");
    fireEvent.mouseDown(screen.getByRole("tab", { name: "Items (1)" }), { button: 0, ctrlKey: false });
    expect((screen.getByLabelText("Quantity for line 1") as HTMLInputElement).value).toBe("100");
    expect(read.mock.calls.every(([api]) => api.method === "GET")).toBe(true);
  });

  it("applies PO Number on Go and Filters Clear restores all filter values and list rows", () => {
    render(<SESCreate />);
    fireEvent.change(screen.getByRole("textbox", { name: "PO Number" }), { target: { value: "470000181" } });
    fireEvent.click(screen.getByRole("button", { name: "Go" }));
    expect(screen.getByRole("cell", { name: /^172$/ })).toBeInTheDocument();
    fireEvent.change(screen.getByRole("textbox", { name: "PO Number" }), { target: { value: "999999" } });
    fireEvent.change(screen.getByRole("textbox", { name: "Supplier" }), { target: { value: "OTHER" } });
    fireEvent.click(screen.getByRole("button", { name: "Go" }));
    expect(screen.queryByRole("cell", { name: /^172$/ })).not.toBeInTheDocument();
    fireEvent.click(within(screen.getByRole("region", { name: "Filters" })).getByRole("button", { name: "Clear" }));
    expect(screen.getByRole("textbox", { name: "PO Number" })).toHaveValue("");
    expect(screen.getByRole("textbox", { name: "Supplier" })).toHaveValue("");
    expect(screen.getByRole("cell", { name: /^172$/ })).toBeInTheDocument();
    expect(read).not.toHaveBeenCalled();
  });

  it("cancels a pending lookup when opening New and preserves filter PO when returning", async () => {
    let release: (rows: Record<string, unknown>[]) => void = () => {};
    read.mockImplementationOnce(() => new Promise((resolve) => { release = resolve; }));
    render(<SESCreate />);
    fireEvent.change(screen.getByRole("textbox", { name: "PO Number" }), { target: { value: "00410000750" } });
    fireEvent.click(screen.getByRole("button", { name: "Search PO" }));
    const signal = read.mock.calls[0][2] as AbortSignal;
    fireEvent.click(screen.getByRole("button", { name: "Create" }));
    expect(signal.aborted).toBe(true);
    await act(async () => release([{ GateId: "OLD" }]));
    expect(screen.getByRole("textbox", { name: "Reference Purchase Order *" })).toHaveValue("");
    fireEvent.click(screen.getByRole("button", { name: "Back" }));
    expect(screen.getByRole("textbox", { name: "PO Number" })).toHaveValue("00410000750");
    expect(screen.getByRole("textbox", { name: "Gate ID" })).toHaveValue("");
  });

  it("returns unique Gates and never hydrates item values", async () => {
    const { result } = renderHook(() => useSesGateSelection("00410000750", true));
    await act(() => result.current.search());
    expect(result.current.lookup.ids).toEqual(["2008260015", "2008260016"]);
    expect(read).toHaveBeenCalledTimes(1);
    await act(() => result.current.pick("2008260015"));
    expect(result.current.gate.row?.GateStatus).toBe("SES POSTED");
    expect(read).toHaveBeenLastCalledWith(dmrApi, dmrApi.endpoint, expect.any(AbortSignal));
  });

  it("does not search or select in read-only mode", async () => {
    const { result } = renderHook(() => useSesGateSelection("470000181", false));
    await act(() => result.current.search());
    await act(() => result.current.pick("2008260015"));
    expect(read).not.toHaveBeenCalled();
    expect(result.current.gate.id).toBe("");
  });

  it("aborts old searches on PO change and old status reads on Clear", async () => {
    let release: (rows: Record<string, unknown>[]) => void = () => {};
    read.mockImplementationOnce(() => new Promise((resolve) => { release = resolve; }));
    const { result, rerender } = renderHook(({ po }) => useSesGateSelection(po, true), { initialProps: { po: "1" } });
    let pending: Promise<void> = Promise.resolve();
    act(() => { pending = result.current.search(); });
    const signal = read.mock.calls[0][2] as AbortSignal;
    rerender({ po: "2" });
    expect(signal.aborted).toBe(true);
    await act(async () => { release([{ GateId: "OLD" }]); await pending; });
    expect(result.current.lookup.ids).toEqual([]);
    await act(() => result.current.search());
    read.mockImplementationOnce(() => new Promise((resolve) => { release = resolve; }));
    act(() => { pending = result.current.pick("2008260015"); });
    const statusSignal = read.mock.calls.at(-1)?.[2] as AbortSignal;
    act(() => result.current.reset());
    expect(statusSignal.aborted).toBe(true);
    await act(async () => { release([{ GateId: "2008260015", GateStatus: "OLD" }]); await pending; });
    expect(result.current.gate).toMatchObject({ id: "", row: null, loading: false });
  });

  it("preserves an empty result and exposes lookup/status failures without writing", async () => {
    const { result } = renderHook(() => useSesGateSelection("1", true));
    read.mockResolvedValueOnce([]);
    await act(() => result.current.search());
    expect(result.current.lookup).toMatchObject({ active: true, ids: [], error: "" });
    read.mockRejectedValueOnce(new Error("SAP unavailable"));
    await act(() => result.current.search());
    expect(result.current.lookup.error).toBe("SAP unavailable");
    await act(() => result.current.search());
    read.mockRejectedValueOnce(new Error("DMR unavailable"));
    await act(() => result.current.pick("2008260015"));
    expect(result.current.gate).toMatchObject({ error: "DMR unavailable", row: null, loading: false });
  });
});