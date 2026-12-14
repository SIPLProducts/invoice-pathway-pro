import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { DashboardTable } from "./DashboardTable";
import { buildDashboardRows, type DashboardRow } from "@/lib/dashboardData";

afterEach(cleanup);
const sources = Array.from({ length: 45 }, (_, index) => ({ GateId: `200726${String(index).padStart(4, "0")}`, Plant: "2007", GateStatus: "OPEN", InvoiceNo: `INV-${index}` }));
const types = Object.fromEntries(sources.map(row => [row.GateId, "DMR"]));
const rows = buildDashboardRows(sources, [], types).rows;

describe("complete dashboard table data", () => {
  it("keeps later-page receipts reachable, and sorting returns to the first sorted page", () => {
    render(<DashboardTable rows={rows} unmatched={[]} />);
    const table = screen.getByRole("table");
    expect(within(table).getByText("2007260044")).toBeInTheDocument();
    expect(within(table).queryByText("2007260000")).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Next table page" }));
    expect(within(table).getByText("2007260024")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Sort by Receipt / Gate ID" }));
    expect(within(table).getByText("2007260000")).toBeInTheDocument();
    expect(within(table).queryByText("2007260024")).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Next table page" }));
    fireEvent.click(screen.getByRole("button", { name: "Next table page" }));
    expect(within(table).getByText("2007260044")).toBeInTheDocument();
  });
  it("replaces stale page data after a filter narrows the dataset", () => {
    const mounted = render(<DashboardTable rows={rows} unmatched={[]} />);
    fireEvent.click(screen.getByRole("button", { name: "Next table page" }));
    mounted.rerender(<DashboardTable rows={rows.slice(0, 1)} unmatched={[]} />);
    expect(screen.getByText("2007260000")).toBeInTheDocument();
    expect(screen.queryByText("2007260024")).not.toBeInTheDocument();
  });
  it("sorts Line Items numerically and renders the new reference and approval columns", () => {
    const detailSources = [
      { GateId: "G1", Plant: "2007", GateStatus: "OPEN", ReferenceDoc: "PO-1", Items: Array.from({ length: 10 }, () => ({ Material: "M" })) },
      { GateId: "G2", Plant: "2007", GateStatus: "OPEN", Items: [{ Material: "M" }, { Material: "M" }] },
    ];
    const detailRows = buildDashboardRows(detailSources, [], { G1: "DMR", G2: "DMR" }, undefined, [{ gate_id: "G1", status: "Approved", current_level: 1 }]).rows;
    render(<DashboardTable rows={detailRows} unmatched={[]} />);
    fireEvent.click(screen.getByRole("button", { name: "Sort by Line Items" }));
    const dataRows = within(screen.getByRole("table")).getAllByRole("row").slice(1);
    expect(within(dataRows[0]).getByText("G2")).toBeInTheDocument();
    expect(within(dataRows[1]).getByText("G1")).toBeInTheDocument();
    expect(screen.getByText("Approved")).toBeInTheDocument();
    expect(screen.getByText("PO-1")).toBeInTheDocument();
  });
  it("shows safe states when an incomplete row has no approval or posting text", () => {
    const incomplete = { ...rows[0], approval: undefined, posting: undefined } as unknown as DashboardRow;
    render(<DashboardTable rows={[incomplete]} unmatched={[]} />);
    expect(screen.getByText("Not submitted")).toBeInTheDocument();
    expect(screen.getByText("Needs review")).toBeInTheDocument();
  });
});
