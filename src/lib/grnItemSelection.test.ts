import { describe, expect, it } from "vitest";
import type { SapApi } from "./sapApisStore";
import { GRN_POST_API } from "./grnRequest";
import { GRN_NO_CHECKED_ROWS, checkedGrnRows, grnCheckAllState, grnCheckedRequestPreflight, setAllGrnItemsChecked } from "./grnItemSelection";

const api = { name: GRN_POST_API, requestPayloadSource: "screen" } as SapApi;
const header = { docDate: "2026-12-01", deliveryNote: "INV-1", receivedBy: "SUNIL" };
const row = (item: string, ok = true) => ({ ok, item, sloc: "ST00", unloadingPoint: "GATE1", qty: "5" });

describe("Create GRN Item OK selection", () => {
  it("checks all, unchecks all and reports partial selection without mutating rows", () => {
    const rows = [row("10"), row("20")];
    expect(grnCheckAllState(rows)).toBe(true);
    const unchecked = setAllGrnItemsChecked(rows, false);
    expect(unchecked.every((line) => line.ok === false)).toBe(true);
    expect(rows.every((line) => line.ok === true)).toBe(true);
    expect(grnCheckAllState(unchecked)).toBe(false);
    expect(grnCheckAllState([rows[0], unchecked[1]])).toBe("indeterminate");
    expect(grnCheckAllState([])).toBe(false);
  });

  it("builds a request from only checked rows while preserving their SAP item numbers", () => {
    const rows = [row("10"), row("20", false), row("30")];
    expect(checkedGrnRows(rows).map((line) => line.item)).toEqual(["10", "30"]);
    const result = grnCheckedRequestPreflight(api, "2026-12-02", rows, header);
    expect(result.issues).toEqual([]);
    expect(result.body).toMatchObject({
      StorageLocations: "10:ST00,30:ST00",
      UnloadingPoints: "10:GATE1,30:GATE1",
      Quantities: "10:5,30:5",
    });
  });

  it("maps selected-row validation back to the visible table line", () => {
    const rows = [row("10", false), { ...row("20"), unloadingPoint: "" }];
    const result = grnCheckedRequestPreflight(api, "2026-12-02", rows, header);
    expect(result.fields).toEqual([{ row: 1, field: "unloadingPoint" }]);
    expect(result.issues).toContain("Unloading Point — line 2.");
  });

  it("blocks posting when no Item OK row is checked", () => {
    const result = grnCheckedRequestPreflight(api, "2026-12-02", [row("10", false)], header);
    expect(result.body).toBeUndefined();
    expect(result.issues).toEqual([GRN_NO_CHECKED_ROWS]);
  });

  it("keeps exact configured JSON unchanged for a checked selection", () => {
    const configured = { ...api, requestPayloadSource: "configured", requestPayloadJson: '{"PostingDate":"2026-12-01","StorageLocations":"10:ST00"}' } as SapApi;
    const result = grnCheckedRequestPreflight(configured, "2026-12-02", [row("10")], header);
    expect(result.body).toEqual({ PostingDate: "2026-12-01", StorageLocations: "10:ST00" });
  });
});
