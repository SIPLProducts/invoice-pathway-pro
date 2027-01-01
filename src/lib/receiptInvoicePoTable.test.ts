import { describe, expect, it } from "vitest";
import { matchReceiptPoLine, receiptInvoicePoTable } from "./receiptValidation";

type Row = Record<string, string | number | boolean>;
const po = "410000962";
const lines = Array.from({ length: 96 }, (_, i) => ({ PoNumber: po, PoItem: String(i + 1), Material: `M${i}`, Description: `Material ${i}`, Unit: "TON", OpenQuantity: 100, PoQuantity: 200 }));
const map = (line: Record<string, unknown>): Row => ({ materials_code: String(line.Material), materials_description: String(line.Description), po_number: String(line.PoNumber), po_item: String(line.PoItem), uom: String(line.Unit), open_quantity: Number(line.OpenQuantity), po_quantity: Number(line.PoQuantity), invoice_quantity: 0, invoice_value: 0 });

describe("Invoice-led PO enrichment", () => {
  it("keeps 47 invoice lines against 96 PO lines in invoice order", () => {
    const invoice: Row[] = Array.from({ length: 47 }, (_, i) => ({ materials_code: `M${46-i}`, materials_description: `Printed invoice ${i}`, invoice_quantity: i + 1, invoice_value: (i + 1) * 10, uom: "MT" }));
    const result = receiptInvoicePoTable(invoice, lines, po, map);
    expect(result.rows).toHaveLength(47);
    expect(result.unmatched).toEqual([]);
    expect(result.rows.map(row => row.materials_code)).toEqual(invoice.map(row => row.materials_code));
    result.rows.forEach((row, i) => expect(row).toMatchObject({ materials_description: `Printed invoice ${i}`, invoice_quantity: i + 1, invoice_value: (i + 1) * 10, uom: "TON", po_item: String(47-i), open_quantity: 100 }));
  });
  it("shows ten invoice materials only and enriches unique exact descriptions", () => {
    const invoice: Row[] = Array.from({ length: 10 }, (_, i) => ({ materials_description: `material ${i}`, invoice_quantity: 2 }));
    const result = receiptInvoicePoTable(invoice, lines, po, map);
    expect(result.rows).toHaveLength(10);
    expect(result.rows.map(row => row.materials_code)).toEqual(Array.from({ length: 10 }, (_, i) => `M${i}`));
    expect(result.unmatched).toEqual([]);
  });
  it("never drops ambiguous or unmatched invoice rows or guesses conflicting codes", () => {
    const invoice: Row[] = [{ materials_description: "Material 0", invoice_quantity: 4 }, { materials_code: "NO", materials_description: "Material 1", invoice_quantity: 5 }];
    const result = receiptInvoicePoTable(invoice, [...lines, { ...lines[0], PoItem: "999" }], po, map);
    expect(result.rows).toEqual(invoice);
    expect(result.unmatched).toEqual(invoice);
    expect(matchReceiptPoLine({ Material: "NO", Description: "Material 1" }, lines, po)).toBeUndefined();
  });
  it("preserves repeated lines and reviewed edits across reordered PO responses", () => {
    const invoice: Row[] = [{ materials_code: "M0", invoice_quantity: 2 }, { materials_code: "M0", invoice_quantity: 3 }];
    const first = receiptInvoicePoTable(invoice, lines, po, map).rows;
    first[1].goods_receipt_quantity = 3;
    const second = receiptInvoicePoTable(invoice, [...lines].reverse().map(line => ({ ...line, OpenQuantity: 50 })), po, map, first);
    expect(second.rows).toHaveLength(2);
    expect(second.rows.map(row => row.invoice_quantity)).toEqual([2, 3]);
    expect(second.rows[1]).toMatchObject({ goods_receipt_quantity: 3, open_quantity: 50, po_item: "1" });
  });
  it("does not transfer reviewed edits to another PO", () => {
    const invoice: Row[] = [{ materials_code: "M0", po_number: po, invoice_quantity: 2 }];
    const old = receiptInvoicePoTable(invoice, lines, po, map).rows;
    old[0].goods_receipt_quantity = 8;
    const result = receiptInvoicePoTable(invoice, lines.map(line => ({ ...line, PoNumber: "NEW" })), "NEW", map, old);
    expect(result.rows).toEqual(invoice);
    expect(result.unmatched).toEqual(invoice);
  });
  it("refreshes the current edited invoice set without restoring removed rows", () => {
    const current: Row[] = [{ materials_code: "M1", invoice_quantity: 12, invoice_value: 120, goods_receipt_quantity: 4 }];
    const result = receiptInvoicePoTable(current, lines, po, map);
    expect(result.rows).toHaveLength(1);
    expect(result.rows[0]).toMatchObject({ invoice_quantity: 12, invoice_value: 120, goods_receipt_quantity: 4, po_item: "2" });
  });
  it("keeps 47 invoice rows and maps 68 supplied PO rows with quantities and storage", () => {
    const actualLines = Array.from({ length: 68 }, (_, i) => ({
      PoNumber: po, PoItem: String((i + 1) * 10), Material: `M${i}`, MaterialDesc: `Material ${i}`,
      Unit: "ST", OpenQuantity: 6, PoQuantity: 6, StorageLocation: "ST00",
    }));
    const actualMap = (line: Record<string, unknown>): Row => ({
      materials_code: String(line.Material), materials_description: String(line.MaterialDesc),
      po_number: String(line.PoNumber), po_item: String(line.PoItem), uom: String(line.Unit),
      open_quantity: Number(line.OpenQuantity), po_quantity: Number(line.PoQuantity),
      storage_location: String(line.StorageLocation), invoice_quantity: 0, invoice_value: 0,
    });
    const invoice: Row[] = Array.from({ length: 47 }, (_, i) => ({
      materials_code: `M${i}`, materials_description: `Material ${i}`,
      invoice_quantity: i + 1, invoice_value: (i + 1) * 10, goods_receipt_quantity: 2,
    }));
    const result = receiptInvoicePoTable(invoice, actualLines, po, actualMap);
    expect(result.rows).toHaveLength(47);
    expect(result.unmatched).toEqual([]);
    result.rows.forEach((row, i) => expect(row).toMatchObject({
      po_quantity: 6, open_quantity: 6, storage_location: "ST00", po_item: String((i + 1) * 10),
      invoice_quantity: i + 1, invoice_value: (i + 1) * 10, goods_receipt_quantity: 2,
    }));
  });
  describe("owner's PO 410000964 response", () => {
    const sap = [["10", "13000470", "INTER COMP. TEST MATERIAL", 20], ["20", "13000470", "INTER COMP. TEST MATERIAL", 10],
      ["30", "13000427", "COMPNENT MATERAIL 4 (SUB CON PO)", 5], ["40", "13000471", "INTER COMP. TEST MATERIAL 2.O", 3],
      ["50", "13000471", "INTER COMP. TEST MATERIAL 2.O", 2]].map(([item, material, desc, qty]) => ({
      GrQuantity: 0, Material: material, MaterialDesc: desc, OpenQuantity: qty, Plant: "2007", PoItem: item,
      PoNumber: "410000964", PoQuantity: qty, StorageLocation: "ST00", Unit: "TON" }));
    const sapMap = (line: Record<string, unknown>): Row => ({
      materials_code: String(line.Material), materials_description: String(line.MaterialDesc), po_number: String(line.PoNumber),
      po_item: String(line.PoItem), uom: String(line.Unit), open_quantity: Number(line.OpenQuantity),
      po_quantity: Number(line.PoQuantity), storage_location: String(line.StorageLocation) });
    const blank = { po_quantity: 0, open_quantity: 0, storage_location: "", po_item: "", uom: "TON" };
    const invoice = (): Row[] => sap.map((line, i) => ({ ...blank, materials_code: String(line.Material),
      materials_description: String(line.MaterialDesc), invoice_quantity: i + 1, invoice_value: 100 + i }));
    it("maps PO Quantity, Open Qty and Storage Location by material code and description", () => {
      const result = receiptInvoicePoTable(invoice(), sap, "410000964", sapMap);
      expect(result.unmatched).toEqual([]);
      expect(result.rows.map(row => [row.po_item, row.po_quantity, row.open_quantity, row.storage_location])).toEqual([
        ["10", 20, 20, "ST00"], ["20", 10, 10, "ST00"], ["30", 5, 5, "ST00"], ["40", 3, 3, "ST00"], ["50", 2, 2, "ST00"]]);
      expect(result.rows.map(row => [row.invoice_quantity, row.invoice_value])).toEqual([[1, 100], [2, 101], [3, 102], [4, 103], [5, 104]]);
      // The enriched rows keep their PO items on a later refresh.
      expect(receiptInvoicePoTable(result.rows, [...sap].reverse(), "410000964", sapMap).rows).toEqual(result.rows);
    });
    it("replaces a captured PO Item or storage location that the PO does not have", () => {
      const rows = invoice();
      rows[2] = { ...rows[2], po_item: "3", storage_location: "MAIN" };
      const result = receiptInvoicePoTable(rows, sap, "410000964", sapMap);
      expect(result.rows[2]).toMatchObject({ po_item: "30", po_quantity: 5, open_quantity: 5, storage_location: "ST00", invoice_quantity: 3 });
    });
    it("respects a PO Item the user already chose and pairs the other row with the remaining item", () => {
      const rows = invoice();
      rows[0] = { ...rows[0], po_item: "20" };
      const result = receiptInvoicePoTable(rows, sap, "410000964", sapMap);
      expect(result.rows.slice(0, 2).map(row => [row.po_item, row.open_quantity])).toEqual([["20", 10], ["10", 20]]);
    });
    it("leaves a repeated material for review when the invoice and PO counts differ", () => {
      const rows = invoice().slice(0, 1);
      const result = receiptInvoicePoTable(rows, sap, "410000964", sapMap);
      expect(result.rows).toEqual(rows);
      expect(result.unmatched).toEqual(rows);
    });
  });
  describe("INNOVATIVE supplier part numbers in SAP descriptions", () => {
    const supplierPo = "480009914";
    const sap = [{ PoNumber: supplierPo, PoItem: "120", Material: "17002782",
      Materialdesc: "BOWDEN CABLE LH - A4007600204", Unit: "EA", OpenQuantity: 5, PoQuantity: 5, StorageLocation: "ST00" }];
    const invoice: Row[] = [{ materials_code: "A4007600204", materials_description: "LU BOWDEN CABLE LH / HANDLE INR",
      po_number: supplierPo, po_item: "", po_quantity: 0, open_quantity: 0, storage_location: "", uom: "PC",
      invoice_quantity: 5, invoice_value: 1171.4 }];
    const supplierMap = (line: Record<string, unknown>): Row => ({ materials_code: String(line.Material),
      materials_description: String(line.Materialdesc), po_number: String(line.PoNumber), po_item: String(line.PoItem),
      po_quantity: Number(line.PoQuantity), open_quantity: Number(line.OpenQuantity), storage_location: String(line.StorageLocation), uom: String(line.Unit) });
    it("maps the complete OEM part to the SAP material and PO references without changing invoice values", () => {
      const result = receiptInvoicePoTable(invoice, sap, supplierPo, supplierMap);
      expect(result.unmatched).toEqual([]);
      expect(result.rows[0]).toMatchObject({ materials_code: "17002782", po_item: "120", po_quantity: 5,
        open_quantity: 5, storage_location: "ST00", uom: "EA", invoice_quantity: 5, invoice_value: 1171.4,
        materials_description: "LU BOWDEN CABLE LH / HANDLE INR" });
      expect(matchReceiptPoLine(result.rows[0], sap, supplierPo)).toBe(sap[0]);
      expect(receiptInvoicePoTable(result.rows, sap, supplierPo, supplierMap).rows).toEqual(result.rows);
    });
    it("keeps configured and OCR material aliases paired for later validation", () => {
      const result = receiptInvoicePoTable([{ ...invoice[0], Material: "A4007600204" }], sap, supplierPo, supplierMap);
      expect(result.rows[0]).toMatchObject({ Material: "17002782", materials_code: "17002782" });
      expect(matchReceiptPoLine(result.rows[0], sap, supplierPo)).toBe(sap[0]);
    });
    it("does not match a substring of a different OEM part number", () => {
      const result = receiptInvoicePoTable(invoice, [{ ...sap[0], Materialdesc: "BOWDEN CABLE - XA40076002040" }], supplierPo, supplierMap);
      expect(result.unmatched).toEqual(invoice);
      expect(result.rows).toEqual(invoice);
    });
    it("keeps ambiguous supplier parts for review and excludes other POs", () => {
      expect(receiptInvoicePoTable(invoice, [...sap, { ...sap[0], PoItem: "130" }], supplierPo, supplierMap).unmatched).toEqual(invoice);
      expect(receiptInvoicePoTable(invoice, [{ ...sap[0], PoNumber: "OTHER" }], supplierPo, supplierMap).unmatched).toEqual(invoice);
    });
    it("honors the selected PO item among duplicate part numbers", () => {
      const result = receiptInvoicePoTable([{ ...invoice[0], po_item: "130" }], [...sap, { ...sap[0], PoItem: "130", OpenQuantity: 8 }], supplierPo, supplierMap);
      expect(result.unmatched).toEqual([]);
      expect(result.rows[0]).toMatchObject({ materials_code: "17002782", po_item: "130", open_quantity: 8 });
    });
  });
});


it('pairs both displayed and retained Unit aliases with the matched PO without changing invoice quantity', () => {
  const poLine = { PoNumber: 'PO1', PoItem: '10', Material: 'M1', Unit: 'TON', PoQuantity: 20, OpenQuantity: 7, StorageLocation: 'ST00' };
  const result = receiptInvoicePoTable<Row>([{ materials_code: 'M1', Unit: 'MT', uom: 'MT', invoice_quantity: 3 }], [poLine], 'PO1', line => ({ materials_code: String(line.Material), uom: String(line.Unit), po_quantity: Number(line.PoQuantity), open_quantity: Number(line.OpenQuantity), storage_location: String(line.StorageLocation) }));
  expect(result.rows[0]).toMatchObject({ Unit: 'TON', uom: 'TON', invoice_quantity: 3, po_quantity: 20, open_quantity: 7, storage_location: 'ST00' });
});
