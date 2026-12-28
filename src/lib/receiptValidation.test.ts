import { describe, expect, it } from "vitest";
import { matchReceiptPoLine, mergeReceiptPoItems, receiptInvoiceReference, receiptPoTable, receiptReference, validateReceiptPo } from "./receiptValidation";
import { receiptTypeFromState } from "./receiptEntry";

const line = { PoNumber: "00410000810", PoItem: "10", Material: "M1", Unit: "EA", OpenQuantity: "10", Vendor: "V1", GstNumber: "27AAACU0042B1Z5" };
const header = { vendor: "V1", gst: "27AAACU0042B1Z5" };
const row = { po_number: line.PoNumber, po_item: "10", materials_code: "M1", uom: "EA", quantity: "2.75" };
const checks = (items: Record<string, unknown>[] = [row], lines: Record<string, unknown>[] = [line]) => validateReceiptPo(header, items, lines, line.PoNumber);
const result = (label: string, results = checks()) => results.find((check) => check.label === label)?.state;

describe("M3 SAP reference validation", () => {
  it.each(["MT", "TM"])("uses PO TON instead of OCR %s without converting quantity or amount", unit => {
    const invoice = { Material: "M1", Quantity: "35.09", Unit: unit, invoice_value: "173213.41" };
    const sap = { ...line, Unit: "TON" };
    const map = () => ({ Material: "M1", Unit: "TON" });
    expect(mergeReceiptPoItems([invoice], [sap], line.PoNumber, map)[0]).toEqual({ ...invoice, Unit: "TON" });
    const first = receiptPoTable([invoice], [sap], line.PoNumber, map).rows;
    expect(receiptPoTable([invoice], [sap], line.PoNumber, map, first).rows[0]).toEqual({ ...invoice, Unit: "TON" });
  });
  it("keeps OCR unit when PO unit is missing or conflicting", () => {
    const invoice = { Material: "M1", Unit: "MT" };
    for (const sap of [{ ...line, Unit: "" }, { ...line, Unit: "TON", Uom: "KG" }]) {
      expect(mergeReceiptPoItems([invoice], [sap], line.PoNumber, () => ({ Material: "M1", Unit: "" }))[0].Unit).toBe("MT");
    }
  });
  it("applies each distinct PO unit to its own invoice line", () => {
    const lines = [{ ...line, Unit: "TON" }, { ...line, PoItem: "20", Unit: "KG" }];
    const invoice = [{ Material: "M1", PoItem: "10", Unit: "MT", Quantity: "35.09" }, { Material: "M1", PoItem: "20", Unit: "TM", Quantity: "2" }];
    const result = receiptPoTable<Record<string, string | number | boolean>>(invoice, lines, line.PoNumber, sap => ({ Material: "M1", PoItem: String(sap.PoItem), Unit: String(sap.Unit) }));
    expect(result.rows.map(row => [row.Unit, row.Quantity])).toEqual([["TON", "35.09"], ["KG", "2"]]);
  });
  it("retains one invoice value independently of ten PO items and repeated lookup", () => {
    const invoice = [{ Quantity: "35.24", invoice_value: "173213.41", Unit: "MT" }];
    const originalHeader = { TotalAmount: "204,392.00", sgst: "15589.21", cgst: "15589.21" };
    const first = receiptPoTable<Record<string, string | number | boolean>>(invoice, multiPo, "410024555", mapTable);
    const second = receiptPoTable<Record<string, string | number | boolean>>(invoice, multiPo, "410024555", mapTable, first.rows);
    expect(receiptInvoiceReference(originalHeader, invoice)).toEqual({ invoiceValue: 173213.41, payableValue: 204392 });
    expect(second.unmatched).toEqual(invoice);
    expect(receiptInvoiceReference({}, second.rows).invoiceValue).toBeUndefined();
  });
  it("distinguishes missing invoice value from taxes and preserves exact zero", () => {
    expect(receiptInvoiceReference({ sgst: "15589.21", cgst: "15589.21" }, [{ Quantity: "35.24" }]).invoiceValue).toBeUndefined();
    expect(receiptInvoiceReference({ TotalInvoiceValue: 0 }, [{ amount: 42 }]).invoiceValue).toBe(0);
    expect(receiptInvoiceReference({}, [{ quantity: "35.09", rate: "10" }]).invoiceValue).toBeCloseTo(350.9, 10);
  });
  it("counts matched and unmatched original lines once, not the PO rows", () => {
    const invoice = [{ PoItem: "30", invoice_value: "100" }, { invoice_value: "200" }];
    const table = receiptPoTable<Record<string, string | number | boolean>>(invoice, multiPo, "410024555", mapTable);
    expect(receiptInvoiceReference({}, invoice).invoiceValue).toBe(300);
    expect(receiptInvoiceReference({}, table.rows).invoiceValue).toBe(100);
    expect(table.unmatched).toEqual([invoice[1]]);
  });
  const multiPo = Array.from({ length: 10 }, (_, i) => ({ PoNumber: "410024555", PoItem: String(30 + i * 10), Material: "13000026", OpenQuantity: [56, 629, 35, 166, 66, 56, 39, 87, 1500, 366][i], Unit: "TON" }));
  const mapTable = (line: Record<string, unknown>) => ({ Material: String(line.Material), PoItem: String(line.PoItem), PoNumber: String(line.PoNumber), OpenQuantity: Number(line.OpenQuantity), Quantity: "0", Unit: String(line.Unit) });
  it("shows all ten distinct PO items without allocating unidentified invoice quantity", () => {
    const invoice = { Material: "", Quantity: "35.24", PoNumber: "410024555" };
    const result = receiptPoTable<Record<string, string | number | boolean>>([invoice], multiPo, "410024555", mapTable);
    expect(result.rows.map(row => row.PoItem)).toEqual(multiPo.map(line => line.PoItem));
    expect(result.rows.map(row => row.OpenQuantity)).toEqual([56, 629, 35, 166, 66, 56, 39, 87, 1500, 366]);
    expect(result.rows.every(row => row.Material === "13000026" && row.Quantity === "")).toBe(true);
    expect(result.unmatched).toEqual([invoice]);
  });
  it("assigns uniquely identified invoice values only to their matching item", () => {
    const invoice = { Material: "13000026", PoItem: "40", Quantity: "35.24", PoNumber: "410024555", amount: "123" };
    const result = receiptPoTable<Record<string, string | number | boolean>>([invoice], multiPo, "410024555", mapTable);
    expect(result.rows[1]).toMatchObject({ Quantity: "35.24", amount: "123", OpenQuantity: 629 });
    expect(result.rows.filter(row => row.Quantity !== "")).toHaveLength(1);
    expect(result.unmatched).toEqual([]);
  });
  it("retains exact edited rows on repeated Enter and refreshes SAP limits", () => {
    const first = receiptPoTable<Record<string, string | number | boolean>>([], multiPo, "410024555", mapTable).rows;
    first[2].Quantity = "20";
    const second = receiptPoTable<Record<string, string | number | boolean>>([], multiPo.map(line => ({ ...line, OpenQuantity: 100 })), "410024555", mapTable, first);
    expect(second.rows).toHaveLength(10);
    expect(second.rows[2]).toMatchObject({ Quantity: "20", OpenQuantity: 100 });
  });
  it("never carries old PO quantities to another PO with the same item numbers", () => {
    const previous = receiptPoTable<Record<string, string | number | boolean>>([{ Material: "13000026", PoItem: "40", PoNumber: "410024555", Quantity: "35.24" }], multiPo, "410024555", mapTable).rows;
    const changed = multiPo.map(line => ({ ...line, PoNumber: "NEW" }));
    expect(receiptPoTable<Record<string, string | number | boolean>>([], changed, "NEW", mapTable, previous).rows.every(row => row.Quantity === "")).toBe(true);
  });
  it("keeps the single-line OCR fallback without using SAP receipt quantities", () => {
    const result = receiptPoTable<Record<string, string | number | boolean>>([{ Material: "", Quantity: "35.24" }], [multiPo[0]], "410024555", mapTable);
    expect(result.rows[0]).toMatchObject({ Material: "13000026", Quantity: "35.24", PoItem: "30" });
    expect(result.unmatched).toEqual([]);
  });
  it("defaults old OCR links to DMR and accepts DSR/DER only", () => {
    expect(receiptTypeFromState(null)).toBe("DMR");
    expect(receiptTypeFromState({ receiptType: "DSR" })).toBe("DSR");
    expect(receiptTypeFromState({ receiptType: "DER" })).toBe("DER");
    expect(receiptTypeFromState({ receiptType: "other" })).toBe("DMR");
  });
  it("matches known vendor and GST values without changing them", () => {
    expect(result("Vendor")).toBe("pass"); expect(result("GST")).toBe("pass");
    expect(header.gst).toBe("27AAACU0042B1Z5");
  });
  it("fails a known vendor mismatch", () => {
    expect(result("Vendor", validateReceiptPo({ ...header, vendor: "V2" }, [row], [line], line.PoNumber))).toBe("fail");
  });
  it("fails a known GST mismatch", () => {
    expect(result("GST", validateReceiptPo({ ...header, gst: "OTHER" }, [row], [line], line.PoNumber))).toBe("fail");
  });
  it("marks missing SAP vendor and GST values unverified", () => {
    const { Vendor, GstNumber, ...without } = line;
    expect(result("Vendor", checks([row], [without]))).toBe("unverified");
    expect(result("GST", checks([row], [without]))).toBe("unverified");
  });
  it("does not guess conflicting vendor, GST or normalized properties", () => {
    expect(result("Vendor", checks([row], [line, { ...line, Vendor: "V2" }]))).toBe("unverified");
    expect(result("GST", checks([row], [{ ...line, Gst: "OTHER" }]))).toBe("unverified");
    expect(receiptReference({ GST_number: "A", gst_number: "B" }, ["GstNumber"])).toBeUndefined();
  });
  it("accepts quantity exactly at the SAP open limit and rejects excess", () => {
    expect(result("Quantity", checks([{ ...row, quantity: "10" }]))).toBe("pass");
    expect(result("Quantity", checks([{ ...row, quantity: "10.01" }]))).toBe("fail");
    expect(result("Quantity", checks([{ ...row, quantity: "10.0000000001" }]))).toBe("fail");
  });
  it("checks submitted Quantity rather than a screen-only GR quantity default", () => {
    expect(result("Quantity", checks([{ ...row, quantity: "10.01", goods_receipt_quantity: 0 }]))).toBe("fail");
  });
  it("aggregates repeated rows for the same PO item", () => {
    expect(result("Quantity", checks([{ ...row, quantity: "6" }, { ...row, quantity: "4" }]))).toBe("pass");
    expect(result("Quantity", checks([{ ...row, quantity: "6" }, { ...row, quantity: "4.01" }]))).toBe("fail");
  });
  it("checks ACCEPTED QTY against Open Qty without limiting Invoice Quantity", () => {
    const acceptedRow = { po_number: line.PoNumber, po_item: "10", materials_code: "M1", uom: "EA", goods_receipt_quantity: "10", invoice_quantity: "100" };
    expect(result("Quantity", checks([acceptedRow]))).toBe("pass");
    expect(result("Quantity", checks([{ ...acceptedRow, goods_receipt_quantity: "10.01" }]))).toBe("fail");
    expect(result("Quantity", checks([{ ...acceptedRow, goods_receipt_quantity: "6" }, { ...acceptedRow, goods_receipt_quantity: "4.01" }]))).toBe("fail");
    expect(result("Quantity", checks([{ ...acceptedRow, goods_receipt_quantity: "" }]))).toBe("unverified");
  });
  it("keeps decimal aggregation within an exact 0.3 limit", () => {
    expect(result("Quantity", checks([{ ...row, quantity: "0.1" }, { ...row, quantity: "0.2" }], [{ ...line, OpenQuantity: "0.3" }]))).toBe("pass");
  });
  it("does not treat missing, negative or invalid SAP limits as verified", () => {
    for (const limit of ["", "-1", "invalid"]) expect(result("Quantity", checks([row], [{ ...line, OpenQuantity: limit }]))).toBe("unverified");
  });
  it("requires unique item matching and matching units", () => {
    expect(result("Quantity", checks([row], [line, { ...line }]))).toBe("unverified");
    expect(result("Quantity", checks([{ ...row, uom: "KG" }]))).toBe("unverified");
    expect(matchReceiptPoLine({ ...row, po_item: "20" }, [line], line.PoNumber)).toBeUndefined();
    expect(matchReceiptPoLine({ ...row, po_number: "OTHER" }, [line], line.PoNumber)).toBeUndefined();
  });
  it("rejects invalid receipt quantities without a false pass", () => {
    expect(result("Quantity", checks([{ ...row, quantity: "-1" }]))).toBe("unverified");
  });
  it("distinguishes missing PO, network failure and pending reads", () => {
    expect(result("PO", validateReceiptPo(header, [row], [], line.PoNumber, { notFound: true }))).toBe("fail");
    expect(result("PO", validateReceiptPo(header, [row], [line], line.PoNumber, { error: "Network failed" }))).toBe("unverified");
    expect(result("Vendor", validateReceiptPo(header, [row], [line], line.PoNumber, { loading: true }))).toBe("unverified");
  });
  it("merges references without replacing invoice quantity, rate or amount", () => {
    const invoice = { Material: "M1", Quantity: "2.75", amount: "123.45", rate: "44.89", Unit: "EA" };
    const merged = mergeReceiptPoItems([invoice], [line], line.PoNumber, () => ({ Material: "M1", Quantity: "10", amount: "999", rate: "99", Unit: "EA", po_item: "10", open_quantity: "10" }));
    expect(merged[0]).toEqual({ ...invoice, po_item: "10", open_quantity: "10" });
    expect(invoice).not.toHaveProperty("po_item");
  });
  it("leaves ambiguous invoice items untouched", () => {
    const invoice = { Material: "M1", Quantity: "2" };
    expect(mergeReceiptPoItems([invoice], [line, { ...line, PoItem: "20" }], line.PoNumber, () => ({ ...invoice, Quantity: "10" }))).toEqual([invoice]);
  });
  it("fills SAP open references over empty-form zero defaults without changing entered quantity", () => {
    expect(mergeReceiptPoItems([{ Material: "M1", Quantity: "2.75", OpenQty: 0 }], [line], line.PoNumber,
      () => ({ Material: "M1", Quantity: "10", OpenQty: 10 }))[0]).toEqual({ Material: "M1", Quantity: "2.75", OpenQty: 10 });
  });
  it("fills missing OCR references from a single PO line while retaining invoice values", () => {
    const invoice = { po_number: "410024705", materials_code: "", po_item: "", profit_center_plant: "", uom: "", storage_location: "", open_qty: 0, quantity: "35.09", materials_description: "Indonesian steam coal (5,000 GAR)" };
    const sap = { PoNumber: "410024705", PoItem: "10", Material: "12005260", Plant: "2019", Unit: "TON", StorageLocation: "ST00", OpenQuantity: "500" };
    const mapped = { ...invoice, materials_code: "12005260", po_item: "10", profit_center_plant: "2019", uom: "TON", storage_location: "ST00", open_qty: 500, quantity: "500", materials_description: "IMPORTED COAL" };
    expect(mergeReceiptPoItems([invoice], [sap], sap.PoNumber, () => mapped)[0]).toEqual({ ...mapped, quantity: "35.09", materials_description: invoice.materials_description });
  });
  it("fills actual null OCR references without copying missing invoice quantities or amounts", () => {
    const invoice = { Material: null, Unit: null, Quantity: null, amount: "", rate: "" };
    const merged = mergeReceiptPoItems([invoice], [line], line.PoNumber, () => ({ Material: "M1", Unit: "EA", Quantity: "10", amount: "99", rate: "9" }));
    expect(merged[0]).toEqual({ ...invoice, Material: "M1", Unit: "EA" });
  });
  it("does not guess unidentified OCR rows against multiple PO lines or multiple invoice rows", () => {
    const invoice = { Material: "", Quantity: "2" };
    const map = () => ({ Material: "M1", Quantity: "10" });
    expect(mergeReceiptPoItems([invoice], [line, { ...line, PoItem: "20" }], line.PoNumber, map)).toEqual([invoice]);
    expect(mergeReceiptPoItems([invoice, invoice], [line], line.PoNumber, map)).toEqual([invoice, invoice]);
  });
  it("never falls back over conflicting PO or material/item identifiers", () => {
    for (const invoice of [{ Material: "OTHER" }, { PoItem: "20" }, { PoNumber: "OTHER" }]) {
      expect(mergeReceiptPoItems([invoice], [line], line.PoNumber, () => ({ Material: "M1" }))).toEqual([invoice]);
    }
    expect(mergeReceiptPoItems([{ Material: "" }], [{ ...line, PoNumber: "OTHER" }], line.PoNumber, () => ({ Material: "M1" }))).toEqual([{ Material: "" }]);
  });
});