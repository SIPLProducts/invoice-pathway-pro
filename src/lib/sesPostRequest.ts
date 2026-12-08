import type { SesItem, SesSheet } from "@/components/ses/sesTypes";

export const SES_POST_API = "Post Service Entry Sheet Against DMR";

/** Format the user's local calendar date without a UTC timezone shift. */
export function localSapDate(date = new Date()): string {
  const pad = (value: number) => String(value).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

export function sharedSesPerformanceDate(items: Pick<SesItem, "performanceDate">[]): string {
  const dates = [...new Set(items.map((item) => item.performanceDate.trim()))];
  return dates.length === 1 ? dates[0] : "";
}

/** Keep one Performance Date across every line while preserving all other item values. */
export function withSesPerformanceDate<T extends Pick<SesSheet, "items">>(sheet: T, performanceDate: string): T {
  return { ...sheet, items: sheet.items.map((item) => ({ ...item, performanceDate })) };
}

/** The SES action contract contains exactly PostingDate and PerformanceDate. */
export function buildSesPostRequest(sheet: { items: Pick<SesItem, "performanceDate">[] }, now = new Date()): Record<string, string> {
  if (!sheet.items.length) throw new Error("Select a DMR with at least one line item before posting.");
  if (sheet.items.some((item) => !item.performanceDate.trim())) {
    throw new Error("Select Performance Date for the line items before posting.");
  }
  const performanceDate = sharedSesPerformanceDate(sheet.items);
  if (!performanceDate) throw new Error("Performance Date must be the same for every line item.");
  return { PostingDate: localSapDate(now), PerformanceDate: performanceDate };
}
