import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { MemoryRouter } from "react-router-dom";
import DMRNew from "@/pages/DMRNew";
vi.mock("@/hooks/useDmrAttachment", () => ({ useDmrAttachment: () => ({ file: null, pending: null, error: "", busy: false, select: vi.fn(), prepare: vi.fn() }) }));
vi.mock("@/hooks/useDmrDraft", () => ({ useDmrDraft: () => ({ available: false, draft: null, error: "" }) }));
vi.mock("@/hooks/useDmrInvoiceCheck", () => ({ useDmrInvoiceCheck: () => ({ blocked: false, invoiceKey: "invoice_no", message: "", invalid: false, checking: false }) }));
import { vehicleCalendarDate } from "@/lib/dmrVehicleDateTime";

const { submit } = vi.hoisted(() => ({ submit: vi.fn(async (_body: Record<string, unknown>, _options: unknown) => ({ ok: false, error: "Test rejection" })) }));
vi.mock("@/lib/alerts", () => ({ alertError: vi.fn(), alertSuccess: vi.fn() }));
vi.mock("@/lib/sapConnection", () => ({ useSapConnection: () => {} }));
vi.mock("@/components/ui/calendar", () => ({
  Calendar: ({ onSelect }: { onSelect: (date: Date | undefined) => void }) =>
    <input type="date" aria-label="Calendar date" onChange={(event) => onSelect(vehicleCalendarDate(event.target.value))} />,
}));
vi.mock("@/lib/sapApisStore", () => ({
  GATE_AMOUNT_KEYS: [],
  useSapApis: () => [{ name: "Create DMR", method: "POST", status: "Active", endpoint: "/configured/create", requestHeaderFields: [
    { key: "VehicleReportDate", label: "Vehicle Report Date", type: "date", required: true },
    { key: "VehicleReportTime", label: "Vehicle Report Time", type: "time", required: true },
    { key: "VehicleReleaseDate", label: "Vehicle Release Date", type: "date" },
    { key: "VehicleReleaseTime", label: "Vehicle Release Time", type: "time" },
  ], requestItemFields: [] }],
}));
vi.mock("@/hooks/useSapCreate", () => ({ useSapCreate: () => ({ submit, loading: false, proxyConfigured: true }) }));
vi.mock("@/hooks/useSapPoLookup", () => ({ useSapPoLookup: () => ({ lookup: vi.fn(), reset: vi.fn(), lines: [], loading: false }) }));

afterEach(() => { cleanup(); vi.clearAllMocks(); });
function selectDateTime(label: string, value: string) {
  fireEvent.click(screen.getByRole("button", { name: `Choose ${label}` }));
  const [date, time] = value.split("T");
  fireEvent.change(screen.getByLabelText("Calendar date"), { target: { value: date } });
  fireEvent.change(screen.getByLabelText(`${label} time`), { target: { value: time } });
  fireEvent.click(screen.getByRole("button", { name: "Done" }));
}
describe("Create DMR combined vehicle values", () => {
  it("saves separate configured report/release properties from the two combined selections", () => {
    render(<MemoryRouter><DMRNew /></MemoryRouter>);
    selectDateTime("Vehicle Report Date & Time", "2026-12-03T11:48");
    selectDateTime("Vehicle Release Date & Time", "2026-12-03T12:49");
    fireEvent.click(screen.getByRole("button", { name: "Save DMR" }));
    expect(submit.mock.calls[0]?.[0]).toEqual({ VehicleReportDate: "2026-12-03", VehicleReportTime: "11:48", VehicleReleaseDate: "2026-12-03", VehicleReleaseTime: "12:49" });
  });
  it("opening an existing OCR selection preserves its seconds when saved unchanged", () => {
    const header = { VehicleReportDate: "2026-12-03", VehicleReportTime: "11:48:27" };
    render(<MemoryRouter initialEntries={[{ pathname: "/dmr/new", state: { ocr: { header, items: [] } } }]}><DMRNew /></MemoryRouter>);
    fireEvent.click(screen.getByRole("button", { name: "Choose Vehicle Report Date & Time" }));
    fireEvent.click(screen.getByRole("button", { name: "Done" }));
    fireEvent.click(screen.getByRole("button", { name: "Save DMR" }));
    expect(submit.mock.calls[0]?.[0]).toEqual({ ...header, VehicleReleaseDate: "", VehicleReleaseTime: "" });
  });
  it("clearing report values retains existing required validation and blocks submission", () => {
    render(<MemoryRouter><DMRNew /></MemoryRouter>);
    selectDateTime("Vehicle Report Date & Time", "2026-12-03T11:48:27");
    fireEvent.click(screen.getByRole("button", { name: "Clear Vehicle Report Date & Time" }));
    fireEvent.click(screen.getByRole("button", { name: "Save DMR" }));
    expect(submit).not.toHaveBeenCalled();
    expect(screen.getByRole("button", { name: "Choose Vehicle Report Date & Time" })).toHaveAttribute("aria-invalid", "true");
  });
  it("keeps a partial OCR date when the other pair is edited", () => {
    render(<MemoryRouter initialEntries={[{ pathname: "/dmr/new", state: { ocr: { header: { VehicleReportDate: "2026-12-03" }, items: [] } } }]}><DMRNew /></MemoryRouter>);
    selectDateTime("Vehicle Release Date & Time", "2026-12-03T12:49:31");
    fireEvent.click(screen.getByRole("button", { name: "Save DMR" }));
    expect(submit).not.toHaveBeenCalled();
    expect(screen.getByRole("button", { name: "Choose Vehicle Report Date & Time" })).toHaveAttribute("aria-invalid", "true");
    expect(screen.getByRole("button", { name: "Clear Vehicle Report Date & Time" })).toBeEnabled();
  });
  it("does not invent a time when only a calendar date is selected", () => {
    render(<MemoryRouter><DMRNew /></MemoryRouter>);
    fireEvent.click(screen.getByRole("button", { name: "Choose Vehicle Report Date & Time" }));
    fireEvent.change(screen.getByLabelText("Calendar date"), { target: { value: "2026-12-02" } });
    expect(screen.getByRole("button", { name: "Done" })).toBeDisabled();
    expect(submit).not.toHaveBeenCalled();
  });
});
vi.mock("@/lib/auth", () => ({ useAuth: () => ({ can: () => true, user: {id:"form-test-user"} }) }));
