import { describe, expect, it } from "vitest";
import { GRN_ACTIONS, canWriteGrn, isGrnDisplay, grnMovementForAction } from "./grnActions";

describe("GRN actions", () => {
  it("shows movement 102 when Cancel is selected", () => {
    expect(grnMovementForAction("A04 Cancel", "101")).toBe("102");
  });

  it("restores movement 101 for Goods Receipt", () => {
    expect(grnMovementForAction("A01 Goods Receipt", "102")).toBe("101");
  });

  it("restores movement 101 on reset", () => {
    expect(grnMovementForAction("", "102")).toBe("101");
  });

  it("preserves the current movement in Display", () => {
    expect(grnMovementForAction("A03 Display", "102")).toBe("102");
  });
  it("removes Change and keeps Goods Receipt, Display, and Cancel", () => {
    expect([...GRN_ACTIONS]).toEqual(["A01 Goods Receipt", "A03 Display", "A04 Cancel"]);
    expect(canWriteGrn("A02 Change")).toBe(false);
  });

  it("makes Display read-only and blocks writes", () => {
    expect(isGrnDisplay("A03 Display")).toBe(true);
    expect(canWriteGrn("A03 Display")).toBe(false);
    expect(isGrnDisplay("A01 Goods Receipt")).toBe(false);
    expect(canWriteGrn("A01 Goods Receipt")).toBe(true);
    expect(canWriteGrn("A04 Cancel")).toBe(true);
    expect(canWriteGrn("")).toBe(false);
  });
});