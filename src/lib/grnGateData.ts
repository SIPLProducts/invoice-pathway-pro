import { getPath } from "./getPath";
import type { SapApi } from "./sapApisStore";

export type GrnRow = Record<string, string | boolean>;

function text(row: Record<string, unknown>, ...keys: string[]): string {
  for (const key of keys) {
    const value = getPath(row, key);
    if (value !== undefined && value !== null && String(value).trim()) return String(value);
  }
  return "";
}

export function grnGateReadPath(api: SapApi, childKey?: string): string {
  const url = new URL(api.endpoint, api.baseUrl || window.location.origin);
  if (childKey) {
    const expand = url.searchParams.get("$expand");
    if (!expand) url.searchParams.set("$expand", childKey);
    else if (!expand.split(",").some((part) => part.trim().split("(")[0] === childKey)) {
      url.searchParams.set("$expand", `${expand},${childKey}`);
    }
  }
  return url.pathname + url.search;
}

export function findGrnGate(rows: Record<string, unknown>[], id: string, key = "gate_id") {
  return rows.find((row) => text(row, key) === id);
}

/** Only selected DMR data is mapped; workflow defaults and posting dates belong to the screen. */
export function grnDataFromGate(dmr: Record<string, unknown>, childKey: string | undefined, emptyRow: () => GrnRow) {
  const value = childKey ? getPath(dmr, childKey) : undefined;
  const items = Array.isArray(value) ? value.filter((item): item is Record<string, unknown> =>
    !!item && typeof item === "object" && !Array.isArray(item)) : [];
  const vendor = text(dmr, "vendor");
  const plant = text(dmr, "plant");
  return {
    header: {
      plant, vendor, supplier: vendor, poNumber: text(dmr, "po_number", "reference_doc") || text(items[0] || {}, "po_number"),
      vendorName: text(dmr, "vendor_name"), deliveryNote: text(dmr, "invoice_no", "reference_doc"),
      headerText: text(dmr, "remarks"), docDate: text(dmr, "gate_date").slice(0, 10),
      postalCode: text(dmr, "postal_code"), city: text(dmr, "city"),
      purchasingGroup: text(dmr, "purchasing_group"), orderedBy: text(dmr, "ordered_by"),
    },
    rows: items.length ? items.map((item) => ({
      ...emptyRow(), material: text(item, "material"), matText: text(item, "material_desc"), qty: text(item, "quantity"),
      eun: text(item, "unit"), sloc: text(item, "storage_location"), storageLocation: text(item, "storage_location"),
      batch: text(item, "batch"), serial: text(item, "serial", "serial_no"), plant: text(item, "plant") || plant,
      purchaseOrder: text(item, "po_number"), poItem: text(item, "po_item"), item: text(item, "item_no"), vendor, supplier: vendor,
    })) : [emptyRow()],
  };
}