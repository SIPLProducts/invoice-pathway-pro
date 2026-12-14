import { fireEvent, render, screen, cleanup } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { afterEach, describe, expect, it, vi } from "vitest";
import DMRNew from "@/pages/DMRNew";
vi.mock("@/hooks/useDmrAttachment", () => ({ useDmrAttachment: () => ({ file: null, pending: null, error: "", busy: false, select: vi.fn(), prepare: vi.fn() }) }));
vi.mock("@/hooks/useDmrDraft", () => ({ useDmrDraft: () => ({ available: false, draft: null, error: "" }) }));
vi.mock("@/hooks/useDmrInvoiceCheck", () => ({ useDmrInvoiceCheck: () => ({ blocked: false, invoiceKey: "invoice_no", message: "", invalid: false, checking: false }) }));

const { lookup } = vi.hoisted(() => ({ lookup: vi.fn(async () => {}) }));
vi.mock("@/lib/sapConnection", () => ({ useSapConnection: () => {} }));
vi.mock("@/lib/sapApisStore", () => ({
  GATE_AMOUNT_KEYS: [],
  useSapApis: () => [{ name: "Create DMR", method: "POST", status: "Active", endpoint: "/configured/create", requestHeaderFields: [], requestItemFields: [] }],
}));
vi.mock("@/hooks/useSapCreate", () => ({ useSapCreate: () => ({ submit: vi.fn(), loading: false, proxyConfigured: true }) }));
vi.mock("@/hooks/useSapPoLookup", () => ({
  useSapPoLookup: () => ({ lookup, reset: vi.fn(), lines: [], loading: false, error: null, notFound: false }),
}));
vi.mock("@/hooks/useSapObdLookup", () => ({
  useSapObdLookup: () => { throw new Error("New DMR must not initialize OBD lookup"); },
}));

afterEach(() => { cleanup(); vi.clearAllMocks(); });
describe("New DMR PO-only Enter", () => {
  it("sends the exact PO identifier to PO lookup on click and keyboard Enter without using OBD", () => {
    render(<MemoryRouter><DMRNew /></MemoryRouter>);
    const input = screen.getByRole("textbox", { name: "PO Number" });
    fireEvent.change(input, { target: { value: "00410000750" } });
    fireEvent.click(screen.getByRole("button", { name: /^Enter$/ }));
    expect(lookup).toHaveBeenNthCalledWith(1, "00410000750");
    fireEvent.keyDown(input, { key: "Enter" });
    expect(lookup).toHaveBeenNthCalledWith(2, "00410000750");
    expect(lookup).toHaveBeenCalledTimes(2);
  });
});
vi.mock("@/lib/auth", () => ({ useAuth: () => ({ can: () => true, user: {id:"form-test-user"} }) }));
