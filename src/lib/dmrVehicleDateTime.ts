import type { FieldDef } from "./sapApisStore";

type Values = Record<string, string | number | boolean | undefined>;
const normalize = (key: string) => key.toLowerCase().replace(/[\s_\-./]+/g, "");

export function vehicleDateTimePair(field: FieldDef, fields: FieldDef[]) {
  const key = normalize(field.key);
  const prefix = key === "vehiclereportdate" ? "vehiclereport" : key === "vehiclereleasedate" ? "vehiclerelease" : undefined;
  if (!prefix) return undefined;
  const times = fields.filter((candidate) => normalize(candidate.key) === `${prefix}time`);
  if (times.length !== 1) return undefined;
  return { date: field, time: times[0], label: prefix === "vehiclereport" ? "Vehicle Report Date & Time" : "Vehicle Release Date & Time" };
}

/** Presentation only: never infer a missing part or convert through UTC. */
export function vehicleDateTimeValue(date: unknown, time: unknown): string {
  const d = String(date ?? "").trim();
  const t = String(time ?? "").trim().replace(/\.0+$/, "");
  if (!/^\d{4}-\d{2}-\d{2}$/.test(d) || !/^\d{2}:\d{2}(:\d{2}(\.\d{1,3})?)?$/.test(t)) return "";
  return `${d}T${t}`;
}

/** Minute-only picker projection; existing seconds remain in the source values until edited. */
export function vehicleDateTimeMinuteValue(date: unknown, time: unknown): string {
  return vehicleDateTimeValue(date, time).slice(0, 16);
}

export function vehicleTimeLabel(time: unknown): string {
  const value = String(time ?? "").trim();
  return /^\d{2}:\d{2}(:\d{2}(\.\d+)?)?$/.test(value) ? value.slice(0, 5) : value;
}

/** Calendar adapters use local components, never UTC parsing or SAP format changes. */
export function vehicleCalendarDate(value: unknown): Date | undefined {
  const text = String(value ?? "").trim();
  if (!/^\d{4}-\d{2}-\d{2}$/.test(text)) return undefined;
  const [year, month, day] = text.split("-").map(Number);
  const date = new Date(year, month - 1, day);
  return date.getFullYear() === year && date.getMonth() === month - 1 && date.getDate() === day ? date : undefined;
}

export function vehicleDateLabel(value: unknown): string {
  const text = String(value ?? "").trim();
  if (!vehicleCalendarDate(text)) return text;
  const [year, month, day] = text.split("-");
  return `${day}-${month}-${year}`;
}

export function updateVehicleDateTime(values: Values, dateKey: string, timeKey: string, combined: string): Values {
  if (!combined) return { ...values, [dateKey]: "", [timeKey]: "" };
  const [date, time] = combined.split("T");
  if (!date || !time || !vehicleDateTimeValue(date, time)) return values;
  return { ...values, [dateKey]: date, [timeKey]: time.replace(/\.0+$/, "") };
}