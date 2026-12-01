/** Builds the Gate-ID postGoodsReceipt body using each submitted row's SAP item number. */
export function buildGrnPostPayload(
  postingDate: string,
  rows: { item?: unknown; sloc?: unknown; storageLocation?: unknown; serial?: unknown; poItem?: unknown; purchaseOrder?: unknown }[],
): Record<string, string> {
  const s = (v: unknown) => (typeof v === "string" ? v.trim() : v == null ? "" : String(v).trim());
  const locations = rows.map((r) => `${s(r.item)}:${s(r.sloc) || s(r.storageLocation)}`);
  const serials = rows.flatMap((r) => s(r.serial).split(",").map((v) => v.trim()).filter(Boolean).map((v) => `${s(r.item)}:${v}`));
  return {
    PostingDate: s(postingDate).slice(0, 10),
    StorageLocations: locations.join(","),
    Serials: serials.join(","),
  };
}

/** Indexes of lines that have an item number but no serial number. */
export function missingSerialRows(rows: { item?: unknown; serial?: unknown }[]): number[] {
  const s = (v: unknown) => (v == null ? "" : String(v).trim());
  return rows.map((r, i) => (!s(r.serial).split(",").some((v) => v.trim()) ? i : -1)).filter((i) => i >= 0);
}

export type GrnInputIssue = { row: number; field: "item" | "sloc" | "serial" };

export function missingGrnInputs(rows: Parameters<typeof buildGrnPostPayload>[1]): GrnInputIssue[] {
  const s = (v: unknown) => v == null ? "" : String(v).trim();
  return rows.flatMap((r, row) => {
    const fields: GrnInputIssue["field"][] = [];
    if (!s(r.item)) fields.push("item");
    if (!(s(r.sloc) || s(r.storageLocation))) fields.push("sloc");
    if (!s(r.serial).split(",").some((v) => v.trim())) fields.push("serial");
    return fields.map((field) => ({ row, field }));
  });
}
