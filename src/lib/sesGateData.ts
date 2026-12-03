import { getPath } from "./getPath";
import type { SesItem, SesSheet } from "@/components/ses/sesTypes";

export function sesGateText(row: Record<string, unknown>, ...keys: string[]): string {
  for (const key of keys) {
    const value = getPath(row, key);
    if (value !== undefined && value !== null && String(value).trim()) return String(value);
  }
  return "";
}
export function sesGateItems(row: Record<string, unknown>, childKey?: string): Record<string, unknown>[] {
  const value = getPath(row, childKey || "_Item");
  return Array.isArray(value) ? value.filter((item): item is Record<string, unknown> => !!item && typeof item === "object" && !Array.isArray(item)) : [];
}
export function sesGatePo(row: Record<string, unknown>, childKey?: string): string {
  return sesGateText(row, "po_number", "reference_doc") || sesGateText(sesGateItems(row, childKey)[0] || {}, "po_number");
}
export function sesSheetFromGate(blank: SesSheet, row: Record<string, unknown>, childKey?: string): SesSheet {
  const supplier = sesGateText(row, "vendor_name", "vendor");
  const numeric = (item: Record<string, unknown>, key: string) => {
    const value = Number(sesGateText(item, key));
    return Number.isFinite(value) ? value : 0;
  };
  const items: SesItem[] = sesGateItems(row, childKey).map((item) => ({
    poItem: sesGateText(item, "po_item", "item_no"), product: sesGateText(item, "material"),
    description: sesGateText(item, "material_desc"), productTypeGroup: sesGateText(item, "product_type_group"),
    orderedQty: numeric(item, "quantity"), unit: sesGateText(item, "unit"), quantity: sesGateText(item, "quantity"),
    startDate: "", endDate: "", performanceDate: sesGateText(item, "performance_date").slice(0, 10),
    openQty: numeric(item, "open_qty"), priceUnit: sesGateText(item, "price_unit"),
    glAccount: sesGateText(item, "gl_account"), netAmount: numeric(item, "net_amount"), price: numeric(item, "price"),
    currency: sesGateText(item, "currency"), taxCode: sesGateText(item, "tax_code"), taxDate: "", supplier, notes: "",
  }));
  return { ...blank, gateId: sesGateText(row, "gate_id"), poNumber: sesGatePo(row, childKey), supplier,
    postingDate: sesGateText(row, "posting_date") || blank.postingDate,
    reference: sesGateText(row, "invoice_no", "reference_doc"), items };
}
