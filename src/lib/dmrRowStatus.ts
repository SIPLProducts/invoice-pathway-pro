import { getPath } from "./getPath";

/** Presentation only: retain SAP status values and identifiers unchanged. */
export function dmrRowStatusTone(row: Record<string, unknown>) {
  const status = String(getPath(row, "gate_status") ?? "").trim().replace(/\s+/g, " ").toUpperCase();
  if (!status) return undefined;
  return status === "GR POSTED" ? "receipt" : status === "SES POSTED" ? "service" : status === "CANCELLED" ? "cancelled" : "other";
}

export function dmrRowStatusClass(row: Record<string, unknown>): string {
  const tone = dmrRowStatusTone(row);
  return tone ? `dmr-status-row dmr-status-${tone}` : "";
}
