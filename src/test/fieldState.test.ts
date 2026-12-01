import { expect, it } from "vitest";
import { fieldState, missingRequired } from "@/lib/fieldState";

it("marks empty editable fields as empty for the neutral grey bottom accent", () => expect(fieldState(" ")).toBe("empty"));
it("treats zero as filled", () => expect(fieldState(0)).toBe("filled"));
it("marks missing required fields red only after validation", () => {
  expect(missingRequired("", true, false)).toBe(false);
  expect(fieldState("", { invalid: missingRequired("", true, true) })).toBe("invalid");
});
it("keeps optional blanks neutral grey after validation", () => expect(fieldState("", { invalid: missingRequired("", false, true) })).toBe("empty"));
it("clears the required-missing error when corrected", () => expect(fieldState("ST00", { invalid: missingRequired("ST00", true, true) })).toBe("filled"));
it("does not warn on readonly or disabled blanks", () => {
  expect(fieldState("", { readOnly: true, invalid: true })).toBe("neutral");
  expect(fieldState("", { disabled: true })).toBe("neutral");
});