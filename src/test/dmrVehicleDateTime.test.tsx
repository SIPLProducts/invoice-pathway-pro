import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { MemoryRouter } from "react-router-dom";
import DMRNew from "@/pages/DMRNew";

const { submit } = vi.hoisted(() => ({ submit: vi.fn(async (_body: Record<string, unknown>, _options: unknown) => ({ ok: false, error: "Test rejection" })) }));
vi.mock("@/lib/alerts", () => ({ alertError: vi.fn(), alertSuccess: vi.fn() }));
vi.mock("@/lib/sapConnection", () => ({ useSapConnection: () => {} }));
vi.mock("@/lib/sapApisStore", () => ({
  GATE_AMOUNT_KEYS: [],
  useSapApis: () => [{ name: "Create DMR", endpoint: "/configured/create", requestHeaderFields: [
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
  fireEvent.change(screen.getByLabelText(label, { selector: "input" }), { target: { value } });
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
});