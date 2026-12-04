import { describe, expect, it } from "vitest";
import { receiptEntryDirty, receiptSwitchNeedsConfirmation } from "./receiptEntry";

describe("receipt session rules", () => {
  it("requires confirmation only for a different type with unsaved entries", () => {
    expect(receiptSwitchNeedsConfirmation("DMR", "DSR", true)).toBe(true);
    expect(receiptSwitchNeedsConfirmation("DSR", "DER", true)).toBe(true);
    expect(receiptSwitchNeedsConfirmation("DMR", "DMR", true)).toBe(false);
    expect(receiptSwitchNeedsConfirmation("DMR", "DER", false)).toBe(false);
  });
  it("recognizes configured defaults without marking schema arrival as edits", () => {
    expect(receiptEntryDirty({}, [{}], { Plant: "1000", quantity: 0 }, { Unit: "EA" }, true)).toBe(false);
    expect(receiptEntryDirty({}, [], {}, { Unit: "EA" }, true)).toBe(false);
    expect(receiptEntryDirty({ Plant: "1000", quantity: "0" }, [{ Unit: "EA" }], { Plant: "1000", quantity: 0 }, { Unit: "EA" }, true)).toBe(false);
  });
  it("tracks header, line and added-row changes", () => {
    expect(receiptEntryDirty({ Vendor: "V1" }, [], {}, {}, false)).toBe(true);
    expect(receiptEntryDirty({}, [{ Quantity: "2.75" }], {}, { Quantity: 0 }, true)).toBe(true);
    expect(receiptEntryDirty({}, [{}, {}], {}, {}, true)).toBe(true);
  });
});