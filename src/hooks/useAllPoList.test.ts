import { act, renderHook, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { ALL_PO_LIST_CONFIG } from "@/lib/allPoList";
import { readSapConfigured } from "@/lib/sapConfiguredRead";
import { useAllPoList } from "./useAllPoList";

vi.mock("@/lib/sapApisStore", () => ({ useSapApis: () => [ALL_PO_LIST_CONFIG] }));
vi.mock("@/lib/sapConfiguredRead", () => ({ readSapConfigured: vi.fn() }));
const row = { PoNumber: "470000176", GateId: "2005260011", ItemNo: "10" };

describe("All PO List loading", () => {
  beforeEach(() => vi.clearAllMocks());
  it("loads the configured all-item endpoint on entry", async () => {
    vi.mocked(readSapConfigured).mockResolvedValue([row]);
    const { result } = renderHook(() => useAllPoList());
    await waitFor(() => expect(result.current.loading).toBe(false));
    expect(result.current.rows).toEqual([row]);
    expect(readSapConfigured).toHaveBeenCalledWith(ALL_PO_LIST_CONFIG, ALL_PO_LIST_CONFIG.endpoint, expect.any(AbortSignal));
  });
  it("ignores an old result after refresh and shows only the complete current result", async () => {
    let finish: (rows: Record<string, unknown>[]) => void = () => {};
    vi.mocked(readSapConfigured).mockReturnValueOnce(new Promise((resolve) => { finish = resolve; })).mockResolvedValueOnce([row]);
    const { result } = renderHook(() => useAllPoList());
    expect(result.current.rows).toEqual([]);
    await act(async () => result.current.refresh());
    await act(async () => finish([{ PoNumber: "old" }]));
    expect(result.current.rows).toEqual([row]);
    expect(result.current.loading).toBe(false);
  });
  it("clears previous counts on refresh failure and permits retry with an empty result", async () => {
    vi.mocked(readSapConfigured).mockResolvedValueOnce([row]).mockRejectedValueOnce(new Error("SAP unavailable")).mockResolvedValueOnce([]);
    const { result } = renderHook(() => useAllPoList());
    await waitFor(() => expect(result.current.loading).toBe(false));
    await act(async () => result.current.refresh());
    expect(result.current.rows).toEqual([]);
    expect(result.current.lastFetched).toBeNull();
    expect(result.current.error).toBe("SAP unavailable");
    await act(async () => result.current.refresh());
    expect(result.current.error).toBe("");
    expect(result.current.rows).toEqual([]);
  });
  it("aborts the outstanding read when leaving the page", () => {
    vi.mocked(readSapConfigured).mockReturnValue(new Promise(() => {}));
    const { unmount } = renderHook(() => useAllPoList());
    const signal = vi.mocked(readSapConfigured).mock.calls[0]?.[2];
    unmount();
    expect(signal?.aborted).toBe(true);
  });
});