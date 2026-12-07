export type GrnPostHeader = { docDate?: unknown; deliveryNote?: unknown; receivedBy?: unknown };
export type GrnPostRow = { item?: unknown; sloc?: unknown; storageLocation?: unknown; serial?: unknown; poItem?: unknown; purchaseOrder?: unknown; qty?: unknown; unloadingPoint?: unknown };
export const grnText = (value: unknown) => value == null ? "" : String(value).trim();
export const validGrnQuantity = (value: unknown) => /^\d+(?:\.\d+)?$/.test(grnText(value)) && /[1-9]/.test(grnText(value));

/** Builds the seven-field postGoodsReceipt body using original SAP item numbers. */
export function buildGrnPostPayload(
  postingDate: string,
  rows: GrnPostRow[],
  header: GrnPostHeader = {},
): Record<string, string> {
  const s = grnText;
  return {
    PostingDate: s(postingDate).slice(0, 10),
    DocumentDate: s(header.docDate).slice(0, 10),
    DeliveryNote: s(header.deliveryNote),
    ReceivedBy: s(header.receivedBy),
    StorageLocations: rows.map((r) => `${s(r.item)}:${s(r.sloc) || s(r.storageLocation)}`).join(","),
    UnloadingPoints: rows.map((r) => `${s(r.item)}:${s(r.unloadingPoint)}`).join(","),
    Quantities: rows.map((r) => `${s(r.item)}:${s(r.qty)}`).join(","),
  };
}

/** Legacy custom templates opt into serials explicitly; never add them to the new default. */
export function buildGrnSerials(rows: GrnPostRow[]): string {
  const s = grnText;
  const serials = rows.flatMap((r) => {
    const values = s(r.serial).split(",").map((v) => v.trim()).filter(Boolean);
    return values.length ? values.map((v) => `${s(r.item)}:${v}`) : [`${s(r.item)}:' '`];
  });
  // Preserve the supplied SAP blank-placeholder format, including its final space.
  const serialText = serials.join(",") + (serials[serials.length - 1]?.endsWith(":' '") ? " " : "");
  return serialText;
}

export type GrnInputIssue = { row: number; field: "item" | "sloc" | "unloadingPoint" | "qty" };

export function missingGrnInputs(rows: GrnPostRow[]): GrnInputIssue[] {
  const s = (v: unknown) => v == null ? "" : String(v).trim();
  return rows.flatMap((r, row) => {
    const fields: GrnInputIssue["field"][] = [];
    if (!s(r.item)) fields.push("item");
    if (!(s(r.sloc) || s(r.storageLocation))) fields.push("sloc");
    if (!s(r.unloadingPoint) || /[:,]/.test(s(r.unloadingPoint))) fields.push("unloadingPoint");
    if (!validGrnQuantity(r.qty)) fields.push("qty");
    return fields.map((field) => ({ row, field }));
  });
}
