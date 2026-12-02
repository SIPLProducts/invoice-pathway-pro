import { act, renderHook, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { GRN_PO_GATE_CONFIG } from "@/lib/grnPoSearch";
import { readSapConfigured } from "@/lib/sapConfiguredRead";
import { useGrnPoSearch } from "./useGrnPoSearch";
vi.mock("@/lib/sapConfiguredRead", () => ({ readSapConfigured: vi.fn() }));
vi.mock("@/lib/sapTarget", () => ({ fillSapPath: (path: string, values: Record<string, string>) => path.replace("{po_number}", encodeURIComponent(values.po_number)) }));
describe("PO lookup lifecycle", () => {
  beforeEach(() => vi.clearAllMocks());
  it("reset ignores a late response and restores the unfiltered selection", async () => {
    let finish: (rows: Record<string, unknown>[]) => void = () => {};
    vi.mocked(readSapConfigured).mockReturnValue(new Promise((resolve) => { finish = resolve; }));
    const { result } = renderHook(() => useGrnPoSearch(GRN_PO_GATE_CONFIG));
    act(() => { void result.current.search("410000750"); });
    expect(result.current.loading).toBe(true);
    act(() => result.current.reset());
    await act(async () => finish([{ GateId: "2007260011" }]));
    expect(result.current.active).toBe(false);
    expect(result.current.ids).toEqual([]);
    expect(result.current.loading).toBe(false);
  });
  it("a newer lookup wins over an older response", async () => {
    let finish: (rows: Record<string, unknown>[]) => void = () => {};
    vi.mocked(readSapConfigured).mockReturnValueOnce(new Promise((resolve) => { finish = resolve; })).mockResolvedValueOnce([{ GateId: "2007260012" }]);
    const { result } = renderHook(() => useGrnPoSearch(GRN_PO_GATE_CONFIG));
    act(() => { void result.current.search("410000750"); });
    await act(async () => result.current.search("410000751"));
    await act(async () => finish([{ GateId: "2007260011" }]));
    expect(result.current.ids).toEqual(["2007260012"]);
  });
  it("failed and empty searches remain filtered with no unrelated IDs", async () => {
    vi.mocked(readSapConfigured).mockRejectedValueOnce(new Error("SAP unavailable")).mockResolvedValueOnce([]);
    const { result } = renderHook(() => useGrnPoSearch(GRN_PO_GATE_CONFIG));
    await act(async () => result.current.search("410000750"));
    expect(result.current.error).toBe("SAP unavailable");
    expect(result.current.active).toBe(true);
    expect(result.current.ids).toEqual([]);
    await act(async () => result.current.search("410000751"));
    await waitFor(() => expect(result.current.loading).toBe(false));
    expect(result.current.active).toBe(true);
    expect(result.current.error).toBe("");
    expect(result.current.ids).toEqual([]);
  });
});