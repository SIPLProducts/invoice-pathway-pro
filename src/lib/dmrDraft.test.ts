import { describe, expect, it } from "vitest";
import { deleteDmrDraft, loadDmrDraft, saveDmrDraft, type DmrDraft } from "./dmrDraft";

const draft: DmrDraft = { version: 1, id: "draft-1", apiName: "Create DMR", savedAt: "2026-12-09T06:00:00Z", header: { Plant: "2007", InvoiceNo: "", ReceivedDate: "2026-12-06" }, items: [{ Quantity: "", po_item: "0010" }], lowConfidence: ["Vendor"], ocrApplied: true };
function storage() {
  const data = new Map<string, string>();
  return { getItem: (key: string) => data.get(key) ?? null, setItem: (key: string, value: string) => { data.set(key, value); }, removeItem: (key: string) => { data.delete(key); } };
}
describe("DMR browser drafts", () => {
  it.each(["DMR", "DSR", "DER"] as const)("preserves %s header tare and GST exactly on resume", type => {
    const store = storage();
    const saved = { ...draft, header: { TareWeight: 0, tare_weight: "12.75", gst: "36AABCG1234N1ZS", net_weight: 70 } };
    saveDmrDraft(store, "user-1", saved, type);
    expect(loadDmrDraft(store, "user-1", type)?.header).toEqual(saved.header);
  });
  it("saves and resumes incomplete entries and original date/OCR/PO values", () => {
    const store = storage();
    saveDmrDraft(store, "user-1", draft);
    expect(loadDmrDraft(store, "user-1")).toEqual(draft);
  });
  it("keeps independent DMR, DSR and DER drafts with legacy DMR storage", () => {
    const store = storage();
    saveDmrDraft(store, "user-1", draft, "DMR");
    saveDmrDraft(store, "user-1", { ...draft, id: "dsr-draft", header: { Remarks: "Service note" } }, "DSR");
    saveDmrDraft(store, "user-1", { ...draft, id: "der-draft", header: { Remarks: "Expense note" } }, "DER");
    expect(loadDmrDraft(store, "user-1", "DMR")?.id).toBe("draft-1");
    expect(loadDmrDraft(store, "user-1", "DSR")?.header.Remarks).toBe("Service note");
    expect(loadDmrDraft(store, "user-1", "DER")?.header.Remarks).toBe("Expense note");
    expect(store.getItem("dmr.entryDraft.v1:user-1")).toContain("draft-1");
    expect(store.getItem("dsr.entryDraft.v1:user-1")).toContain("dsr-draft");
    expect(store.getItem("der.entryDraft.v1:user-1")).toContain("der-draft");
  });
  it("isolates drafts by signed-in account and updates the same draft slot", () => {
    const store = storage();
    saveDmrDraft(store, "user-1", draft);
    expect(loadDmrDraft(store, "user-2")).toBeNull();
    saveDmrDraft(store, "user-1", { ...draft, id: "draft-2", header: { InvoiceNo: "INV-002" } });
    expect(loadDmrDraft(store, "user-1")?.header).toEqual({ InvoiceNo: "INV-002" });
  });
  it("deletes only the submitted version and preserves a newer draft from another tab", () => {
    const store = storage();
    saveDmrDraft(store, "user-1", { ...draft, id: "draft-2" });
    expect(deleteDmrDraft(store, "user-1", "draft-1")).toBe(false);
    expect(loadDmrDraft(store, "user-1")?.id).toBe("draft-2");
    expect(deleteDmrDraft(store, "user-1", "draft-2")).toBe(true);
    expect(loadDmrDraft(store, "user-1")).toBeNull();
  });
  it("surfaces unavailable storage and rejects damaged drafts", () => {
    const store = storage();
    expect(() => saveDmrDraft({ ...store, setItem: () => { throw new Error("Quota exceeded"); } }, "user-1", draft)).toThrow("Quota exceeded");
    store.setItem("dmr.entryDraft.v1:user-1", '{"version":1}');
    expect(() => loadDmrDraft(store, "user-1")).toThrow("could not be read");
    expect(() => saveDmrDraft(store, "", draft)).toThrow("Sign in");
  });
  it("does not serialize unrelated connection or credential metadata", () => {
    const store = storage();
    saveDmrDraft(store, "user-1", { ...draft, proxySecret: "test-only-not-a-real-secret" } as DmrDraft);
    expect(store.getItem("dmr.entryDraft.v1:user-1")).not.toContain("proxySecret");
  });
});