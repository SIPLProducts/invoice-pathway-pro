import { describe, expect, it } from "vitest";
import { formatDateDisplay } from "@/lib/formatDate";
import { mergeColumnsWithData, moveColumnFirst, renameDmrDisplayColumns } from "@/lib/sapApiSchemas";

describe("All DMR display", () => {
  it("moves Status before the other data columns without reordering them", () => {
    const columns = [{ path: "GateId", header: "Gate ID" }, { path: "GateDate", header: "Date" }, { path: "gate_status", header: "Status" }];
    expect(moveColumnFirst(columns, "GateStatus").map(c => c.path)).toEqual(["gate_status", "GateId", "GateDate"]);
    expect(moveColumnFirst(columns.slice(0, 2), "GateStatus")).toEqual(columns.slice(0, 2));
  });
  it("renames only the All DMR Gate ID and Status headings for either SAP naming style", () => {
    const columns = [
      { path: "GateId", header: "Gate ID" },
      { path: "gate_id", header: "Gate ID" },
      { path: "GateStatus", header: "Status" },
      { path: "gate_status", header: "Status" },
      { path: "Plant", header: "Plant" },
    ];
    const renamed = renameDmrDisplayColumns(columns);
    expect(renamed.map(column => column.header)).toEqual(["DR ID", "DR ID", "DR Status", "DR Status", "Plant"]);
    expect(renamed.map(column => column.path)).toEqual(columns.map(column => column.path));
    expect(columns.map(column => column.header)).toEqual(["Gate ID", "Gate ID", "Status", "Status", "Plant"]);
  });
  it("displays dd-mm-yyyy without a timezone shift", () => {
    expect(formatDateDisplay("2026-10-12")).toBe("12-10-2026");
    expect(formatDateDisplay("2026-10-12T23:59:59Z")).toBe("12-10-2026");
  });
  it("preserves times and unknown or invalid dates", () => {
    for (const value of ["10:30:00", "ABC", "2026-02-30", "0000-00-00"]) expect(formatDateDisplay(value)).toBe(value);
    expect(formatDateDisplay(null)).toBe("—");
  });
  it("detects extra ISO date columns even when the first row is empty", () => {
    expect(mergeColumnsWithData([], [{ InvoiceDate: null }, { InvoiceDate: "2026-10-12" }])[0].format).toBe("date");
  });
});