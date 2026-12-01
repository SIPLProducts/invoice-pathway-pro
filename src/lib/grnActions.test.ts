import { describe, expect, it } from "vitest";
import { GRN_ACTIONS, canWriteGrn, isGrnDisplay } from "./grnActions";

describe("GRN actions", () => {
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