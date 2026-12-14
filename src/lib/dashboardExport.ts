import * as XLSX from "xlsx";
import { downloadBlob } from "./dmrExport";
import { DASHBOARD_COLUMNS, type DashboardRow, type DashboardSourceRow } from "./dashboardData";
import { formatDateDisplay } from "./formatDate";
import { getPath } from "./getPath";

export function dashboardExportRows(rows: DashboardRow[]) {
  return rows.map(row => Object.fromEntries(DASHBOARD_COLUMNS.map(column => [column.label, column.key === "receivedDate" ? formatDateDisplay(row[column.key]) : row[column.key]])));
}

export function exportDashboardExcel(rows: DashboardRow[], unmatched: DashboardSourceRow[]) {
  if (!rows.length && !unmatched.length) throw new Error("No dashboard records to export.");
  const book = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(book, XLSX.utils.json_to_sheet(dashboardExportRows(rows)), "Receipts");
  if (unmatched.length) XLSX.utils.book_append_sheet(book, XLSX.utils.json_to_sheet(unmatched.map(row => Object.fromEntries(["GateId", "MaterialDoc", "MaterialDocYear", "ServiceEntrySheet", "PostingDate", "CancelRefDoc", "CancelRefYear"].map(key => [key, String(getPath(row, key) ?? "")])))), "Unmatched documents");
  const bytes = XLSX.write(book, { bookType: "xlsx", type: "array" });
  downloadBlob(new Blob([bytes], { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" }), `Operations_Dashboard_${new Date().toISOString().slice(0, 10)}.xlsx`);
}