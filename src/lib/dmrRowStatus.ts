import { getPath } from "./getPath";

/** Presentation only: retain SAP status values and identifiers unchanged. */
export function dmrRowStatusClass(row: Record<string, unknown>): string {
  const status = String(getPath(row, "gate_status") ?? "").trim().replace(/\s+/g, " ").toUpperCase();
  if (!status) return "";
  const tone = status === "GR POSTED" ? "receipt" : status === "SES POSTED" ? "service" : status === "CANCELLED" ? "cancelled" : "other";
  return `dmr-status-row dmr-status-${tone}`;
}
