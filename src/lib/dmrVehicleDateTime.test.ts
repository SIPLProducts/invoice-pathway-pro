import { describe, expect, it } from "vitest";
import { dmrEntryFields } from "./dmrEntryForm";
import { updateVehicleDateTime, vehicleDateTimePair, vehicleDateTimeValue, vehicleDateTimeMinuteValue, vehicleTimeLabel, vehicleCalendarDate, vehicleDateLabel } from "./dmrVehicleDateTime";

describe.each(["report", "release"])("vehicle %s date and time", (kind) => {
  const dateKey = `vehicle_${kind}_date`;
  const timeKey = `vehicle_${kind}_time`;
  it("splits the combined selection into the original local date and time properties", () => {
    expect(updateVehicleDateTime({ invoice_no: "INV1" }, dateKey, timeKey, "2026-12-03T11:48:27"))
      .toEqual({ invoice_no: "INV1", [dateKey]: "2026-12-03", [timeKey]: "11:48:27" });
  });
  it("clears both properties and keeps unrelated fields", () => {
    expect(updateVehicleDateTime({ [dateKey]: "2026-12-03", [timeKey]: "11:48:27", invoice_no: "INV1" }, dateKey, timeKey, ""))
      .toEqual({ [dateKey]: "", [timeKey]: "", invoice_no: "INV1" });
  });
  it("resolves the configured PascalCase pair without replacing required rules", () => {
    const prefix = kind === "report" ? "VehicleReport" : "VehicleRelease";
    const fields = dmrEntryFields([
      { key: `${prefix}Date`, label: "Date", type: "date", required: true },
      { key: `${prefix}Time`, label: "Time", type: "time", required: true },
    ], []).headerFields;
    const date = fields.find((field) => field.key === `${prefix}Date`);
    expect(date).toBeDefined();
    if (!date) throw new Error("Configured date field missing");
    expect(vehicleDateTimePair(date, fields)).toMatchObject({ date: { key: `${prefix}Date`, required: true }, time: { key: `${prefix}Time`, required: true } });
  });
});

describe("local date/time presentation", () => {
  it("adapts a valid SAP date to local calendar components without a timezone shift", () => {
    const selected = vehicleCalendarDate("2026-12-02");
    expect(selected?.getFullYear()).toBe(2026);
    expect(selected?.getMonth()).toBe(11);
    expect(selected?.getDate()).toBe(2);
    expect(vehicleCalendarDate("")).toBeUndefined();
    expect(vehicleCalendarDate("2026-02-30")).toBeUndefined();
    expect(vehicleDateLabel("2026-12-02")).toBe("02-12-2026");
  });
  it("projects existing seconds to minutes without changing stored values", () => {
    const source = { date: "2026-12-03", time: "11:48:27" };
    expect(vehicleDateTimeMinuteValue(source.date, source.time)).toBe("2026-12-03T11:48");
    expect(vehicleTimeLabel(source.time)).toBe("11:48");
    expect(vehicleTimeLabel("12:49:31.123")).toBe("12:49");
    expect(source.time).toBe("11:48:27");
  });
  it("splits a minute selection without adding seconds or changing the other vehicle pair", () => {
    expect(updateVehicleDateTime({ VehicleReleaseTime: "12:49:31" }, "VehicleReportDate", "VehicleReportTime", "2026-12-03T11:48"))
      .toEqual({ VehicleReleaseTime: "12:49:31", VehicleReportDate: "2026-12-03", VehicleReportTime: "11:48" });
    expect(vehicleDateTimeMinuteValue("2026-12-03", "")).toBe("");
  });
  it("preserves seconds without timezone conversion", () => {
    expect(vehicleDateTimeValue("2026-12-03", "11:48:27")).toBe("2026-12-03T11:48:27");
    expect(vehicleDateTimeValue("2026-12-03", "11:48")).toBe("2026-12-03T11:48");
  });
  it("does not invent missing parts or mutate a partial draft", () => {
    const partial = { vehicle_report_date: "2026-12-03", vehicle_report_time: "" };
    expect(vehicleDateTimeValue(partial.vehicle_report_date, partial.vehicle_report_time)).toBe("");
    expect(updateVehicleDateTime(partial, "vehicle_report_date", "vehicle_report_time", "2026-12-03T")).toBe(partial);
    expect(partial).toEqual({ vehicle_report_date: "2026-12-03", vehicle_report_time: "" });
    expect(vehicleDateTimeValue("", "11:48:27")).toBe("");
  });
});