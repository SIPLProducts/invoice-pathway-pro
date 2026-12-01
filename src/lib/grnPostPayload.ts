/** Builds the Gate-ID postGoodsReceipt body, mapping each item separately. */
export function buildGrnPostPayload(
  postingDate: string,
  rows: { item?: unknown; sloc?: unknown; storageLocation?: unknown; serial?: unknown; poItem?: unknown; purchaseOrder?: unknown }[],
  po: { poNumber?: string; poItem?: string } = {},
): Record<string, string> {
  const s = (v: unknown) => (typeof v === "string" ? v.trim() : v == null ? "" : String(v).trim());
  const locations = rows.map((r) => `${s(r.item)}:${s(r.sloc) || s(r.storageLocation)}`);
  const serials = rows.flatMap((r) => s(r.serial).split(",").map((v) => v.trim()).filter(Boolean).map((v) => `${s(r.item)}:${v}`));
  return {
    ...(rows.length === 1 ? { PoNumber: s(rows[0].purchaseOrder) || s(po.poNumber) } : {}),
    PostingDate: s(postingDate).slice(0, 10),
    StorageLocations: locations.join(","),
    Serials: serials.join(","),
  };
}

/** Only single-item requests require a PO number; PO item is never sent. */
export function missingPoFields(body: Record<string, string>): string[] {
  return "PoNumber" in body && !body.PoNumber ? ["PO Number"] : [];
}

/** Indexes of lines that have an item number but no serial number. */
export function missingSerialRows(rows: { item?: unknown; serial?: unknown }[]): number[] {
  const s = (v: unknown) => (v == null ? "" : String(v).trim());
  return rows.map((r, i) => (!s(r.serial).split(",").some((v) => v.trim()) ? i : -1)).filter((i) => i >= 0);
}

export type GrnInputIssue = { row: number; field: "item" | "sloc" | "serial" | "purchaseOrder" };

export function missingGrnInputs(rows: Parameters<typeof buildGrnPostPayload>[1], poNumber = ""): GrnInputIssue[] {
  const s = (v: unknown) => v == null ? "" : String(v).trim();
  return rows.flatMap((r, row) => {
    const fields: GrnInputIssue["field"][] = [];
    if (!s(r.item)) fields.push("item");
    if (!(s(r.sloc) || s(r.storageLocation))) fields.push("sloc");
    if (!s(r.serial).split(",").some((v) => v.trim())) fields.push("serial");
    if (rows.length === 1 && !(s(r.purchaseOrder) || s(poNumber))) fields.push("purchaseOrder");
    return fields.map((field) => ({ row, field }));
  });
}
