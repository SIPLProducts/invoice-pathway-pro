import { startOfDay, subDays } from "date-fns";
import type { FieldDef } from "./sapApisStore";
import { vehicleCalendarDate } from "./dmrVehicleDateTime";

export const RECEIVED_DATE_ERROR = "Choose Received Date as today or one of the previous two days.";

export function receivedDateField(fields: FieldDef[]): FieldDef | undefined {
  const exact = fields.find((field) => field.key === "received_date");
  if (exact) return exact;
  const matches = fields.filter((field) => field.key.toLowerCase().replace(/[\s_\-./]+/g, "") === "receiveddate");
  return matches.length === 1 ? matches[0] : undefined;
}

export function receivedDateRange(now = new Date()) {
  const today = startOfDay(now);
  return { today, earliest: subDays(today, 2) };
}

export function isAllowedReceivedDate(value: unknown, now = new Date()): boolean {
  const date = value instanceof Date ? value : vehicleCalendarDate(value);
  if (!date || Number.isNaN(date.getTime())) return false;
  const { today, earliest } = receivedDateRange(now);
  const day = startOfDay(date);
  return day >= earliest && day <= today;
}

export function invalidReceivedDate(value: unknown, now = new Date()): boolean {
  return String(value ?? "").trim() !== "" && !isAllowedReceivedDate(value, now);
}