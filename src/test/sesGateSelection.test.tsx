import { act, cleanup, fireEvent, render, renderHook, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import SESCreate from "@/pages/SESCreate";
import { useSesGateSelection } from "@/hooks/useSesGateSelection";
import { sesSheetFromGate } from "@/lib/sesGateData";
import { sampleSheets } from "@/components/ses/sesTypes";

const { read, dmrApi, confirm, success } = vi.hoisted(() => ({
  read: vi.fn(),
  confirm: vi.fn(), success: vi.fn(),
  dmrApi: { name: "Get DMR List", method: "GET", status: "Active", endpoint: "/sap/configured/GateHeader", rowKey: "GateId" },
}));
vi.mock("@/hooks/useGateApis", () => ({ useGateApis: () => ({ apis: [dmrApi], selectedApi: dmrApi }) }));
vi.mock("@/lib/sapConfiguredRead", () => ({ readSapConfigured: read }));
vi.mock("@/lib/alerts", () => ({ confirmAction: confirm, alertSuccess: success, alertError: vi.fn() }));
vi.mock("@/lib/sapApisStore", () => ({ getSapApis: () => [] }));
vi.mock("@/lib/sapApiSchemas", () => ({ buildSchemaFromApi: () => ({ childKey: "_Item" }) }));
const rows = [
  { GateId: "2008260015", GateStatus: "SES POSTED", VendorName: "SAP Supplier", InvoiceNo: "INV-45", PostingDate: "2026-12-03", Plant: "1000", _Item: [{ PoNumber: "00410000750", PoItem: "10", Material: "M1", MaterialDesc: "Maintenance", Quantity: "999", Unit: "EA" }] },
  { GateId: "2008260016", GateStatus: "GR POSTED", _Item: [{ PoNumber: "00410000750" }] },
  { GateId: "2008260017", GateStatus: "OPEN", _Item: [{ PoNumber: "470000181" }] },
];
beforeEach(() => {
  read.mockResolvedValue(rows); confirm.mockResolvedValue(true);
  // JSDOM does not implement scrolling used by the real Select menu.
  HTMLElement.prototype.scrollIntoView = vi.fn();
});
afterEach(() => { cleanup(); vi.clearAllMocks(); });

describe("Service Entry all Gates and selected data", () => {
  const selectGate = async () => {
    await waitFor(() => expect(screen.getByRole("textbox", { name: "DMR No" })).not.toBeDisabled());
    fireEvent.focus(screen.getByRole("textbox", { name: "DMR No" }));
    fireEvent.click(await screen.findByRole("button", { name: "2008260015" }));
    await screen.findByRole("cell", { name: "2008260015" });
  };
  const cancelAction = async () => {
    fireEvent.keyDown(screen.getByRole("combobox", { name: "Action" }), { key: "ArrowDown" });
    fireEvent.click(await screen.findByRole("option", { name: "Cancel" }));
  };
  it("keeps Post/Cancel unavailable and retains selected data when switching actions and applying filters", async () => {
    render(<SESCreate />);
    await selectGate();
    expect(screen.getByRole("button", { name: "Post SES" })).toBeDisabled();
    await cancelAction();
    fireEvent.click(screen.getByRole("button", { name: "Go" }));
    expect(screen.getByRole("cell", { name: "2008260015" })).toBeInTheDocument();
    const cancel = screen.getByRole("button", { name: "Cancel SES" });
    expect(cancel).toBeDisabled(); fireEvent.click(cancel);
    expect(success).not.toHaveBeenCalled();
    expect(confirm).not.toHaveBeenCalled();
    expect(read.mock.calls.every(([api]) => api.method === "GET")).toBe(true);
  });
  it("offers manual Create only without a selected DMR, including inside its editable form", async () => {
    render(<SESCreate />);
    expect(screen.getByRole("button", { name: "Create" })).toBeEnabled();
    await selectGate();
    expect(screen.queryByRole("button", { name: "Create" })).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Edit Gate 2008260015" }));
    expect(screen.queryByRole("button", { name: "Create" })).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Post SES" })).toBeDisabled();
  });
  it("confirmed Reset clears a selected DMR and unsaved form edits, restores Post and manual Create", async () => {
    render(<SESCreate />);
    await selectGate(); await cancelAction();
    fireEvent.click(screen.getByRole("button", { name: "Edit Gate 2008260015" }));
    expect(screen.getByRole("button", { name: "Cancel SES" })).toBeDisabled();
    fireEvent.change(screen.getByRole("textbox", { name: "Reference" }), { target: { value: "UNSAVED" } });
    fireEvent.click(screen.getByRole("button", { name: "Reset" }));
    await waitFor(() => expect(screen.getByRole("textbox", { name: "PO Number" })).toHaveValue(""));
    expect(screen.queryByRole("cell", { name: "2008260015" })).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Create" })).toBeEnabled();
    expect(screen.getByRole("button", { name: "Post SES" })).toBeDisabled();
    await selectGate();
    fireEvent.click(screen.getByRole("button", { name: "Edit Gate 2008260015" }));
    expect(screen.getByRole("textbox", { name: "Reference" })).toHaveValue("INV-45");
    expect(success).not.toHaveBeenCalled();
  });
  it("declining Reset preserves the selected DMR, action and unsaved form values", async () => {
    confirm.mockResolvedValue(false);
    render(<SESCreate />); await selectGate(); await cancelAction();
    fireEvent.click(screen.getByRole("button", { name: "Edit Gate 2008260015" }));
    fireEvent.change(screen.getByRole("textbox", { name: "Reference" }), { target: { value: "KEEP-ME" } });
    fireEvent.click(screen.getByRole("button", { name: "Reset" }));
    await waitFor(() => expect(confirm).toHaveBeenCalledTimes(1));
    expect(screen.getByRole("textbox", { name: "Reference" })).toHaveValue("KEEP-ME");
    expect(screen.getByRole("button", { name: "Cancel SES" })).toBeDisabled();
    fireEvent.click(screen.getByRole("button", { name: "Back" }));
    expect(screen.getByRole("cell", { name: "2008260015" })).toBeInTheDocument();
  });
  it("shows all Gates including posted ones, then filters the exact PO without losing zeros", async () => {
    const { result } = renderHook(() => useSesGateSelection("00410000750", true));
    await waitFor(() => expect(result.current.lookup.ids).toEqual(["2008260015", "2008260016", "2008260017"]));
    expect(read).toHaveBeenCalledWith(dmrApi, "/sap/configured/GateHeader?%24expand=_Item", expect.any(AbortSignal));
    await act(() => result.current.search());
    expect(result.current.lookup.ids).toEqual(["2008260015", "2008260016"]);
    await act(() => result.current.pick("2008260015"));
    expect(result.current.gate.row?.GateStatus).toBe("SES POSTED");
    act(() => result.current.reset());
    expect(result.current.lookup.ids).toHaveLength(3);
    expect(result.current.gate.row).toBeNull();
    expect(read).toHaveBeenCalledTimes(1);
  });
  it("searches by keyboard and fills selected fields and new items without seeding sample sheet 172", async () => {
    render(<SESCreate />);
    await waitFor(() => expect(screen.getByRole("textbox", { name: "DMR No" })).not.toBeDisabled());
    fireEvent.change(screen.getByRole("textbox", { name: "PO Number" }), { target: { value: "00410000750" } });
    fireEvent.keyDown(screen.getByRole("textbox", { name: "PO Number" }), { key: "Enter" });
    fireEvent.focus(screen.getByRole("textbox", { name: "DMR No" }));
    fireEvent.click(await screen.findByRole("button", { name: "2008260015" }));
    expect(await screen.findByText("SES POSTED")).toBeInTheDocument();
    expect(screen.getByRole("textbox", { name: "PO Number" })).toHaveValue("00410000750");
    expect(screen.getByRole("textbox", { name: "Supplier" })).toHaveValue("SAP Supplier");
    expect(screen.getByRole("cell", { name: "2008260015" })).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Edit Gate 2008260015" }));
    expect(screen.getByRole("textbox", { name: "Reference Purchase Order *" })).toHaveValue("00410000750");
    expect(screen.getByRole("textbox", { name: "Reference" })).toHaveValue("INV-45");
    expect(screen.getByLabelText("Posting Date for Goods Receipt")).toHaveValue("2026-12-03");
    expect(screen.getByRole("textbox", { name: "Reference Purchase Order *" })).not.toHaveAttribute("readonly");
    fireEvent.mouseDown(screen.getByRole("tab", { name: "Items (1)" }), { button: 0, ctrlKey: false });
    expect(screen.getByLabelText("Quantity for line 1")).toHaveValue(999);
    fireEvent.click(screen.getByRole("button", { name: "Back" }));
    expect(screen.queryByRole("cell", { name: /^172$/ })).not.toBeInTheDocument();
    expect(read.mock.calls.every(([api]) => api.method === "GET")).toBe(true);
  });
  it("opens selected Gate data in Display without allowing edits or unsaved approval/deletion", async () => {
    render(<SESCreate />);
    await waitFor(() => expect(screen.getByRole("textbox", { name: "DMR No" })).not.toBeDisabled());
    fireEvent.focus(screen.getByRole("textbox", { name: "DMR No" }));
    fireEvent.click(await screen.findByRole("button", { name: "2008260015" }));
    fireEvent.click(await screen.findByRole("button", { name: "Display Gate 2008260015" }));
    expect(screen.getByRole("textbox", { name: "Reference Purchase Order *" })).toHaveValue("00410000750");
    expect(screen.getByRole("textbox", { name: "Reference Purchase Order *" })).toHaveAttribute("readonly");
    expect(screen.queryByRole("button", { name: "Create" })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Delete" })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Send for Approval" })).not.toBeInTheDocument();
    fireEvent.mouseDown(screen.getByRole("tab", { name: "Items (1)" }), { button: 0, ctrlKey: false });
    expect(screen.getByLabelText("Quantity for line 1")).toHaveValue(999);
    expect(screen.getByLabelText("Quantity for line 1")).toHaveAttribute("readonly");
    expect(read.mock.calls.every(([api]) => api.method === "GET")).toBe(true);
  });
  it("Clear restores all Gates and clears selected header data", async () => {
    render(<SESCreate />);
    await waitFor(() => expect(screen.getByRole("textbox", { name: "DMR No" })).not.toBeDisabled());
    fireEvent.focus(screen.getByRole("textbox", { name: "DMR No" }));
    fireEvent.click(await screen.findByRole("button", { name: "2008260015" }));
    await screen.findByText("SES POSTED");
    fireEvent.click(within(screen.getByRole("complementary", { name: "Selection" })).getByRole("button", { name: "Clear" }));
    expect(screen.getByRole("textbox", { name: "PO Number" })).toHaveValue("");
    expect(screen.queryByRole("cell", { name: "2008260015" })).not.toBeInTheDocument();
    fireEvent.focus(screen.getByRole("textbox", { name: "DMR No" }));
    expect(await screen.findByRole("button", { name: "2008260017" })).toBeInTheDocument();
  });
  it("does not select or search when editing is disabled", async () => {
    const { result } = renderHook(() => useSesGateSelection("470000181", false));
    await waitFor(() => expect(result.current.lookup.loading).toBe(false));
    await act(() => result.current.search());
    await act(() => result.current.pick("2008260015"));
    expect(result.current.gate.id).toBe("");
    expect(result.current.lookup.active).toBe(false);
  });
  it("ignores aborted reads and exposes errors rather than partial data", async () => {
    let release: (rows: Record<string, unknown>[]) => void = () => {};
    read.mockImplementationOnce(() => new Promise((resolve) => { release = resolve; }));
    const { unmount } = renderHook(() => useSesGateSelection("1", true));
    const signal = read.mock.calls[0][2] as AbortSignal;
    unmount();
    expect(signal.aborted).toBe(true);
    await act(async () => release(rows));
    read.mockRejectedValueOnce(new Error("SAP unavailable"));
    const { result } = renderHook(() => useSesGateSelection("1", true));
    await waitFor(() => expect(result.current.lookup.error).toBe("SAP unavailable"));
    expect(result.current.lookup.ids).toEqual([]);
    act(() => result.current.reset());
    expect(result.current.lookup.error).toBe("");
  });
  it("maps the selected Gate quantities and reference without changing an existing sheet", () => {
    const previous = structuredClone(sampleSheets[0]);
    const result = sesSheetFromGate(sampleSheets[0], rows[0], "_Item");
    expect(result).toMatchObject({ gateId: "2008260015", poNumber: "00410000750", supplier: "SAP Supplier", reference: "INV-45", postingDate: "2026-12-03" });
    expect(result.items[0]).toMatchObject({ quantity: "999", product: "M1", poItem: "10", unit: "EA" });
    expect(sampleSheets[0]).toEqual(previous);
  });
});
