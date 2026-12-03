import { describe, expect, it } from "vitest";
import { buildGrnReceipt, canPreviewGrnReceipt, type GrnReceiptInput } from "./grnReceipt";
const input: GrnReceiptInput = {
  gateId: "00017", dmr: { GateId: "00017", VendorName: "Vendor", _Item: [{ ItemNo: "10", Material: "0002", InvoiceQuantity: 12, GoodsReceiptQuantity: 9, PoQuantity: 100 }] }, childKey: "_Item",
  header: { postDate: "2026-12-03" }, rows: [{ item: "10", qty: "88" }], request: { PostingDate: "2026-12-01", StorageLocations: "1:OTHER,10:ST00" }, documents: [{ MaterialDoc: "000500", MaterialDocYear: "2026" }],
};
describe("posted GRN receipt", () => {
  it("uses actual configured posting date and preserves SAP identifiers", () => {
    const receipt = buildGrnReceipt(input);
    expect(receipt.fields.postingDate).toBe("01-12-2026");
    expect(receipt.references).toEqual(["000500 / 2026"]);
    expect(receipt.fields.gate).toBe("00017");
  });
  it("keeps invoice and accepted quantities distinct and never uses order or screen quantities", () => {
    expect(buildGrnReceipt(input).items[0]).toMatchObject({ invoiceQty: "12", acceptedQty: "9", material: "0002", storage: "ST00" });
    const empty = buildGrnReceipt({ ...input, dmr: { _Item: [{ ItemNo: "10", PoQuantity: 100 }] } });
    expect(empty.items[0].acceptedQty).toBe("");
    expect(empty.items[0].invoiceQty).toBe("");
  });
  it("leaves unavailable fields blank rather than inventing project, address or DMR numbers", () => {
    expect(buildGrnReceipt(input).fields).toMatchObject({ project: "", vendorAddress: "", dmr: "" });
  });
  it("returns independent receipt values that survive resetting the sources", () => {
    const source = structuredClone(input);
    const receipt = buildGrnReceipt(source);
    source.documents.length = 0; source.rows.length = 0; source.request.PostingDate = "";
    expect(receipt.references).toEqual(["000500 / 2026"]);
    expect(receipt.items).toHaveLength(1);
    expect(receipt.fields.postingDate).toBe("01-12-2026");
  });
  it("does not duplicate items across multiple returned documents", () => {
    const receipt = buildGrnReceipt({ ...input, documents: [...input.documents, { MaterialDoc: "000501", MaterialDocYear: "2026" }] });
    expect(receipt.references).toEqual(["000500 / 2026", "000501 / 2026"]);
    expect(receipt.items).toHaveLength(1);
  });
  it("only permits a successful material-document posting, never Display, reversal or failure", () => {
    expect(canPreviewGrnReceipt(true, "A01 Goods Receipt", input.documents)).toBe(true);
    expect(canPreviewGrnReceipt(false, "A01 Goods Receipt", input.documents)).toBe(false);
    expect(canPreviewGrnReceipt(true, "A04 Cancellation", input.documents)).toBe(false);
    expect(canPreviewGrnReceipt(true, "A03 Display", input.documents)).toBe(false);
    expect(canPreviewGrnReceipt(true, "A01 Goods Receipt", [{ ServiceEntrySheet: "12" }])).toBe(false);
  });
  it("maps submitted sequential prefixes to original SAP items in the receipt", () => {
    const receipt = buildGrnReceipt({ ...input, rows: [{ item: "90" }, { item: "10" }], request: { StorageLocations: "1:ST01,2:ST02" }, itemPrefixes: ["1", "2"] });
    expect(receipt.items.map((item) => item.storage)).toEqual(["ST01", "ST02"]);
  });
});