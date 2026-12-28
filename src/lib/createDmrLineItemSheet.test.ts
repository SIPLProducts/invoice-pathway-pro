import { describe, expect, it } from "vitest";
import type { FieldDef } from "./sapApisStore";
import { buildGateCreatePayload } from "./gateCreatePayload";
import { findMissingRequired } from "@/pages/DMRNew";
import { CREATE_DMR_LINE_NUMBER_KEY, createDmrLineItemSheet } from "./createDmrLineItemSheet";

const configured: FieldDef[] = [
  { key: "company_code", label: "Company Code", type: "string", showInForm: true },
  { key: "materials_code", label: "Materials Code", type: "string", showInForm: true },
  { key: "materials_description", label: "Materials Description", type: "string", showInForm: true },
  { key: "goods_receipt_quantity", label: "Goods Receipt Quantity", type: "number", showInForm: true },
  { key: "invoice_quantity", label: "Invoice Quantity", type: "number", showInForm: true },
  { key: "storage_location", label: "Storage Location", type: "string", showInForm: true },
  { key: "po_number", label: "PO Number", type: "string", showInForm: true },
];

const expectedLabels = [
  "SI.No", "Material", "Material Desc", "HSN Code", "UOM", "PO Quantity", "Open Qty",
  "Invoice Quantity", "ACCEPTED QTY", "Invoice Value", "Storage Location", "MOVEMENT TYPE",
  "Profit Center / Plant", "PO Item", "PO Number", "PO Date", "Company Code", "Currency",
  "WBS ELEMENT", "Supplier Batch", "DATE OF MANUF.", "Material Doc. Year", "Expiry Date",
  "WARRANTY", "BATCH NO", "Requirements date", "Entry Date & Time", "Debit/Credit indicator",
  "Shortage/Brekages", "Remarks",
];

describe("Create DMR line-item sheet", () => {
  it("uses the supplied 30-column sequence and existing SAP keys", () => {
    const fields = createDmrLineItemSheet(configured);
    expect(fields.map((field) => field.label)).toEqual(expectedLabels);
    expect(fields[0].key).toBe(CREATE_DMR_LINE_NUMBER_KEY);
    expect(fields.find((field) => field.label === "Material")?.key).toBe("materials_code");
    expect(fields.find((field) => field.label === "Material Desc")?.key).toBe("materials_description");
    expect(fields.find((field) => field.label === "ACCEPTED QTY")?.key).toBe("goods_receipt_quantity");
    expect(fields.find((field) => field.label === "Open Qty")?.key).toBe("open_quantity");
    expect(fields.find((field) => field.label === "PO Item")?.key).toBe("po_item");
    expect(fields.find((field) => field.label === "SI.No")?.sendToSap).toBe(false);
    expect(fields.find((field) => field.label === "Open Qty")?.sendToSap).toBe(false);
  });

  it("requires the six sheet fields on every line and allows zero Open Qty", () => {
    const fields = createDmrLineItemSheet(configured);
    const row = Object.fromEntries(fields.map((field) => [field.key, field.type === "number" ? 0 : "Filled"]));
    expect(findMissingRequired({}, [row], [], fields)).toBeNull();
    for (const label of ["Material", "Material Desc", "Open Qty", "Storage Location", "PO Item", "PO Number"]) {
      const field = fields.find((candidate) => candidate.label === label)!;
      expect(findMissingRequired({}, [{ ...row, [field.key]: "" }], [], fields)).toBe(`Line 1: ${label} is required`);
    }
  });

  it("keeps SI.No out of the SAP body and maps ACCEPTED QTY to Quantity", () => {
    const body = buildGateCreatePayload({ Plant: "1000" }, [{
      [CREATE_DMR_LINE_NUMBER_KEY]: "1",
      Material: "M1",
      MaterialDesc: "MIXER",
      OpenQty: 10,
      PoItem: "10",
      PoNumber: "4500000000",
      goods_receipt_quantity: "2.75",
      Unit: "EA",
      StorageLocation: "ST00",
    }]);
    const items = body._Item as Record<string, unknown>[];
    expect(items).toHaveLength(1);
    expect(items[0]).not.toHaveProperty(CREATE_DMR_LINE_NUMBER_KEY);
    expect(items[0]).toMatchObject({ Material: "M1", MaterialDesc: "MIXER", Quantity: 2.75, OpenQty: 10, PoItem: "10", PoNumber: "4500000000" });
  });
});
