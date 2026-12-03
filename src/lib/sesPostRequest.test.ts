import { describe, expect, it } from "vitest";
import { samplePoItems } from "@/components/ses/sesTypes";
import { buildSesPostRequest, localSapDate, sharedSesPerformanceDate, withSesPerformanceDate } from "./sesPostRequest";

describe("Post SES request", () => {
  it("sends exactly current local PostingDate and one shared PerformanceDate", () => {
    const sheet = withSesPerformanceDate({ items: samplePoItems }, "2026-12-30");
    const body = buildSesPostRequest(sheet, new Date(2026, 11, 3, 23, 59));
    expect(body).toEqual({ PostingDate: "2026-12-03", PerformanceDate: "2026-12-30" });
    expect(body).not.toHaveProperty("StorageLocations");
    expect(body).not.toHaveProperty("Serials");
    expect(localSapDate(new Date(2026, 0, 2, 0, 1))).toBe("2026-01-02");
  });

  it("applies a date selected on any line to every line without mutating the source", () => {
    const previous = structuredClone(samplePoItems);
    const changed = withSesPerformanceDate({ items: samplePoItems }, "2026-12-30");
    expect(changed.items.map((item) => item.performanceDate)).toEqual(["2026-12-30", "2026-12-30"]);
    expect(sharedSesPerformanceDate(changed.items)).toBe("2026-12-30");
    expect(samplePoItems).toEqual(previous);
  });

  it("requires at least one actual line item", () => {
    expect(() => buildSesPostRequest({ items: [] })).toThrow("Select a DMR with at least one line item before posting.");
  });

  it("requires the shared date on every line", () => {
    const items = withSesPerformanceDate({ items: samplePoItems }, "2026-12-30").items;
    items[1].performanceDate = "";
    expect(() => buildSesPostRequest({ items })).toThrow("Select Performance Date for the line items before posting.");
  });

  it("rejects inconsistent line dates instead of guessing", () => {
    const items = withSesPerformanceDate({ items: samplePoItems }, "2026-12-30").items;
    items[1].performanceDate = "2026-12-29";
    expect(sharedSesPerformanceDate(items)).toBe("");
    expect(() => buildSesPostRequest({ items })).toThrow("Performance Date must be the same for every line item.");
  });
});
