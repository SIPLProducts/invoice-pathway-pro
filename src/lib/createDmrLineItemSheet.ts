import type { FieldDef } from "./sapApisStore";

export const CREATE_DMR_LINE_NUMBER_KEY = "__create_dmr_si_no";

export function isCreateDmrLineNumberField(key: string): boolean {
  return key === CREATE_DMR_LINE_NUMBER_KEY;
}

type SheetField = {
  key: string;
  label: string;
  type: FieldDef["type"];
  aliases?: string[];
  required?: boolean;
  align?: FieldDef["align"];
};

const normalize = (key: string) => key.toLowerCase().replace(/[\s_\-./]+/g, "");

/** The supplied Create_DMR_All_Fields.xlsx line-item order. */
const SHEET: SheetField[] = [
  { key: CREATE_DMR_LINE_NUMBER_KEY, label: "SI.No", type: "string", align: "right" },
  { key: "materials_code", label: "Material", type: "string", aliases: ["Material", "material_code", "MaterialCode", "MaterialsCode"], required: true },
  { key: "materials_description", label: "Material Desc", type: "string", aliases: ["MaterialDesc", "material_description", "MaterialDescription", "MaterialsDescription"], required: true },
  { key: "hsn_code", label: "HSN Code", type: "string", aliases: ["HsnCode", "HSNCode"] },
  { key: "uom", label: "UOM", type: "string", aliases: ["Unit", "Uom", "UOM"] },
  { key: "po_quantity", label: "PO Quantity", type: "number", aliases: ["PoQuantity", "POQuantity"], align: "right" },
  { key: "open_quantity", label: "Open Qty", type: "number", aliases: ["OpenQty", "OpenQuantity"], required: true, align: "right" },
  { key: "invoice_quantity", label: "Invoice Quantity", type: "number", aliases: ["InvoiceQuantity"], align: "right" },
  { key: "goods_receipt_quantity", label: "ACCEPTED QTY", type: "number", aliases: ["Quantity", "GrQuantity", "GoodsReceiptQuantity"], align: "right" },
  { key: "invoice_value", label: "Invoice Value", type: "number", aliases: ["InvoiceValue"], align: "right" },
  { key: "storage_location", label: "Storage Location", type: "string", aliases: ["StorageLocation"], required: true },
  { key: "movement_type", label: "MOVEMENT TYPE", type: "string", aliases: ["MovementType"] },
  { key: "profit_center_plant", label: "Profit Center / Plant", type: "string", aliases: ["Plant", "ProfitCenterPlant"] },
  { key: "po_item", label: "PO Item", type: "string", aliases: ["PoItem", "PurchaseOrderItem"], required: true },
  { key: "po_number", label: "PO Number", type: "string", aliases: ["PoNumber", "PurchaseOrderNumber"], required: true },
  { key: "po_date", label: "PO Date", type: "date", aliases: ["PoDate", "PODate"] },
  { key: "company_code", label: "Company Code", type: "string", aliases: ["CompanyCode"] },
  { key: "currency", label: "Currency", type: "string", aliases: ["Currency"] },
  { key: "wbs_element", label: "WBS ELEMENT", type: "string", aliases: ["WbsElement", "WBSElement"] },
  { key: "supplier_batch", label: "Supplier Batch", type: "string", aliases: ["SupplierBatch"] },
  { key: "date_of_manuf", label: "DATE OF MANUF.", type: "date", aliases: ["DateOfManuf", "DateOfManufacture"] },
  { key: "material_doc_year", label: "Material Doc. Year", type: "string", aliases: ["MaterialDocYear"] },
  { key: "expiry_date", label: "Expiry Date", type: "date", aliases: ["ExpiryDate"] },
  { key: "warranty", label: "WARRANTY", type: "string", aliases: ["Warranty"] },
  { key: "batch_no", label: "BATCH NO", type: "string", aliases: ["BatchNo"] },
  { key: "requirements_date", label: "Requirements date", type: "date", aliases: ["RequirementsDate", "RequirementDate"] },
  { key: "entry_date_time", label: "Entry Date & Time", type: "string", aliases: ["EntryDateTime"] },
  { key: "debit_credit_indicator", label: "Debit/Credit indicator", type: "string", aliases: ["DebitCreditIndicator"] },
  { key: "shortage_breakages", label: "Shortage/Brekages", type: "string", aliases: ["ShortageBreakages", "ShortageBrekages"] },
  { key: "remarks", label: "Remarks", type: "string", aliases: ["Remarks"] },
];

function configuredMatch(configured: FieldDef[], sheet: SheetField): FieldDef | undefined {
  if (isCreateDmrLineNumberField(sheet.key)) return undefined;
  const exact = configured.find((field) => field.key === sheet.key);
  if (exact) return exact;
  const names = new Set([sheet.key, ...(sheet.aliases ?? [])].map(normalize));
  const matches = configured.filter((field) => names.has(normalize(field.key)));
  return matches.length === 1 ? matches[0] : undefined;
}

/**
 * Build the Create DMR/DSR/DER presentation without changing the saved SAP schema.
 * Missing sheet columns are screen-only and are never added to configured SAP writes.
 */
export function createDmrLineItemSheet(configured: FieldDef[]): FieldDef[] {
  const available = configured.filter((field) => field.key && field.showInForm !== false);
  return SHEET.map((sheet) => {
    const match = configuredMatch(available, sheet);
    if (!match) {
      return {
        key: sheet.key,
        label: sheet.label,
        type: sheet.type,
        required: sheet.required,
        showInForm: true,
        sendToSap: false,
        align: sheet.align,
      };
    }
    return {
      ...match,
      label: sheet.label,
      type: sheet.type,
      required: sheet.required ? true : match.required,
      showInForm: true,
      align: sheet.align ?? match.align,
    };
  });
}
