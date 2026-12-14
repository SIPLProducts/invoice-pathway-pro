import { beforeEach, describe, expect, it, vi } from "vitest";
import * as XLSX from "xlsx";
import { exportDashboardExcel } from "./dashboardExport";
import { buildDashboardRows } from "./dashboardData";

const mock = vi.hoisted(() => ({ download: vi.fn() }));
vi.mock("./dmrExport", () => ({ downloadBlob: mock.download }));
beforeEach(() => vi.clearAllMocks());

describe("dashboard workbook", () => {
  it("downloads every filtered receipt beyond the first page and keeps unmatched documents separate", async () => {
    const rows = buildDashboardRows(Array.from({ length: 45 }, (_, index) => ({ GateId: `D${index}`, Plant: "2007", GateStatus: "OPEN" })), [], Object.fromEntries(Array.from({ length: 45 }, (_, index) => [`D${index}`, "DMR"]))).rows;
    exportDashboardExcel(rows, [{ GateId: "2007260999", ServiceEntrySheet: "176" }]);
    expect(mock.download).toHaveBeenCalledTimes(1);
    const blob = mock.download.mock.calls[0][0] as Blob;
    const bytes = await new Promise<ArrayBuffer>((resolve, reject) => { const reader = new FileReader(); reader.onload = () => resolve(reader.result as ArrayBuffer); reader.onerror = reject; reader.readAsArrayBuffer(blob); });
    const book = XLSX.read(bytes, { type: "array" });
    const receiptSheet = XLSX.utils.sheet_to_json(book.Sheets.Receipts);
    const unmatched = XLSX.utils.sheet_to_json(book.Sheets["Unmatched documents"]);
    expect(receiptSheet).toHaveLength(45);
    expect(receiptSheet[44]).toMatchObject({ "Receipt / Gate ID": "D44", Type: "DMR" });
    expect(unmatched).toEqual([{ GateId: "2007260999", ServiceEntrySheet: "176", MaterialDoc: "", MaterialDocYear: "", PostingDate: "", CancelRefDoc: "", CancelRefYear: "" }]);
  });
  it("does not report a successful download for an empty export", () => {
    expect(() => exportDashboardExcel([], [])).toThrow("No dashboard records to export");
    expect(mock.download).not.toHaveBeenCalled();
  });
});