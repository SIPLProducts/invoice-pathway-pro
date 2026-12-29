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
});
