import { describe, expect, it } from "vitest";
import { invalidQuantityFields, isQuantityDraft, isValidQuantity } from "@/lib/quantity";

describe("DMR quantities start at zero", () => {
  it("rejects negative quantities", () => {
    expect(isValidQuantity(-2)).toBe(false);
    expect(isValidQuantity("-0.5")).toBe(false);
  });
  it("rejects typed and pasted negative drafts", () => {
    expect(isQuantityDraft("-")).toBe(false);
    expect(isQuantityDraft("-2")).toBe(false);
    expect(isQuantityDraft(" -2 ")).toBe(false);
  });
  it("accepts zero", () => {
    expect(isValidQuantity(0)).toBe(true);
    expect(isValidQuantity("0")).toBe(true);
  });
  it("accepts positive decimals", () => {
    expect(isValidQuantity("2.75")).toBe(true);
    expect(isValidQuantity(".5")).toBe(true);
    expect(isQuantityDraft("2.75")).toBe(true);
  });
  it("rejects nonnumeric and nonfinite values", () => {
    for (const value of ["abc", "1e3", "NaN", Infinity, "1.2.3", true]) expect(isValidQuantity(value)).toBe(false);
  });
  it("allows clearing while editing without treating a blank as a valid quantity", () => {
    expect(isQuantityDraft("")).toBe(true);
    expect(isQuantityDraft(".")).toBe(true);
    expect(isValidQuantity("")).toBe(false);
    expect(isValidQuantity(".")).toBe(false);
  });
  it("validates prefilled quantities while preserving optional blank and other numeric fields", () => {
    const fields = [{ key: "goods_receipt_quantity", required: true }, { key: "Quantity" }, { key: "weight" }];
    expect(invalidQuantityFields({ goods_receipt_quantity: -2, Quantity: "", weight: -1 }, fields)).toEqual(["goods_receipt_quantity"]);
    expect(invalidQuantityFields({ goods_receipt_quantity: 0, Quantity: "2.75" }, fields)).toEqual([]);
    expect(invalidQuantityFields({ goods_receipt_quantity: "" }, fields)).toEqual(["goods_receipt_quantity"]);
  });
});