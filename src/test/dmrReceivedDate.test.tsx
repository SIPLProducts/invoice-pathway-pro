import { fireEvent, render, screen, cleanup } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import DMRNew from "@/pages/DMRNew";
vi.mock("@/hooks/useDmrAttachment", () => ({ useDmrAttachment: () => ({ file: null, pending: null, error: "", busy: false, select: vi.fn(), prepare: vi.fn() }) }));
vi.mock("@/hooks/useDmrDraft", () => ({ useDmrDraft: () => ({ available: false, draft: null, error: "" }) }));
vi.mock("@/hooks/useDmrInvoiceCheck", () => ({ useDmrInvoiceCheck: () => ({ blocked: false, invoiceKey: "invoice_no", message: "", invalid: false, checking: false }) }));
import { RECEIVED_DATE_ERROR } from "@/lib/dmrReceivedDate";

const { submit, error, config } = vi.hoisted(() => ({ submit: vi.fn(async (_body: Record<string, unknown>) => ({ ok: false })), error: vi.fn(), config: { date: "2026-12-06" } }));
vi.mock("sonner", () => ({ toast: { error, success: vi.fn() } }));
vi.mock("@/lib/sapConnection", () => ({ useSapConnection: () => {} }));
vi.mock("@/lib/sapApisStore", () => ({
  GATE_AMOUNT_KEYS: [],
  useSapApis: () => [{ name: "Create DMR", method: "POST", status: "Active", endpoint: "/configured/create", requestHeaderFields: [
    { key: "ReceivedDate", type: "date", label: "Received Date", defaultValue: config.date },
  ], requestItemFields: [] }],
}));
vi.mock("@/hooks/useSapCreate", () => ({ useSapCreate: () => ({ submit, loading: false, proxyConfigured: true }) }));
vi.mock("@/hooks/useSapPoLookup", () => ({ useSapPoLookup: () => ({ lookup: vi.fn(), reset: vi.fn(), lines: [], loading: false, error: null, notFound: false }) }));

beforeEach(() => {
  vi.useFakeTimers();
  vi.setSystemTime(new Date(2026, 11, 9, 12));
  Object.defineProperty(CSS, "escape", { configurable: true, value: (value: string) => value });
});
afterEach(() => { cleanup(); vi.useRealTimers(); vi.clearAllMocks(); });

describe("Create DMR Received Date submission", () => {
  it("blocks an older prefilled ReceivedDate before any SAP request", () => {
    config.date = "2026-12-06";
    render(<MemoryRouter><DMRNew /></MemoryRouter>);
    fireEvent.click(screen.getByRole("button", { name: "Save DMR" }));
    expect(error).toHaveBeenCalledWith(RECEIVED_DATE_ERROR);
    expect(screen.getByRole("button", { name: /^Received Date$/ })).toHaveAttribute("aria-invalid", "true");
    expect(submit).not.toHaveBeenCalled();
  });
  it("preserves an allowed configured ReceivedDate in the outgoing body", () => {
    config.date = "2026-12-07";
    render(<MemoryRouter><DMRNew /></MemoryRouter>);
    fireEvent.click(screen.getByRole("button", { name: "Save DMR" }));
    expect(submit.mock.calls[0]?.[0]).toEqual({ ReceivedDate: "2026-12-07" });
    expect(error).not.toHaveBeenCalled();
  });
});
vi.mock("@/lib/auth", () => ({ useAuth: () => ({ can: () => true, user: {id:"form-test-user"} }) }));
