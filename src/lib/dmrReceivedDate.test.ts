import { describe, expect, it } from "vitest";
import { invalidReceivedDate, isAllowedReceivedDate, receivedDateField } from "./dmrReceivedDate";

describe("Create DMR Received Date", () => {
  it("allows December 7, 8 and 9 only on December 9, 2026", () => {
    const now = new Date(2026, 11, 9, 23, 59);
    for (const date of ["2026-12-07", "2026-12-08", "2026-12-09"]) expect(isAllowedReceivedDate(date, now)).toBe(true);
    for (const date of ["2026-12-06", "2026-12-10"]) expect(isAllowedReceivedDate(date, now)).toBe(false);
  });
  it("moves to December 8, 9 and 10 on December 10", () => {
    const now = new Date(2026, 11, 10);
    for (const date of ["2026-12-08", "2026-12-09", "2026-12-10"]) expect(isAllowedReceivedDate(date, now)).toBe(true);
    for (const date of ["2026-12-07", "2026-12-11"]) expect(isAllowedReceivedDate(date, now)).toBe(false);
  });
  it("uses calendar days across month and year boundaries", () => {
    for (const date of ["2026-12-30", "2026-12-31", "2027-01-01"]) expect(isAllowedReceivedDate(date, new Date(2027, 0, 1))).toBe(true);
    expect(isAllowedReceivedDate("2026-12-29", new Date(2027, 0, 1))).toBe(false);
    expect(isAllowedReceivedDate("2026-11-29", new Date(2026, 11, 1))).toBe(true);
    expect(isAllowedReceivedDate("2026-11-28", new Date(2026, 11, 1))).toBe(false);
  });
  it("rejects invalid and out-of-range prefilled dates without making blank optional values invalid", () => {
    const now = new Date(2026, 11, 9);
    for (const date of ["not-a-date", "2026-02-30", "2026-12-06", "2026-12-10"]) expect(invalidReceivedDate(date, now)).toBe(true);
    expect(invalidReceivedDate("", now)).toBe(false);
    expect(invalidReceivedDate(undefined, now)).toBe(false);
  });
  it("resolves configured ReceivedDate without guessing ambiguous keys", () => {
    expect(receivedDateField([{ key: "ReceivedDate", label: "Received Date", type: "date" }])?.key).toBe("ReceivedDate");
    expect(receivedDateField([{ key: "ReceivedDate", label: "A", type: "date" }, { key: "received-date", label: "B", type: "date" }])).toBeUndefined();
  });
});