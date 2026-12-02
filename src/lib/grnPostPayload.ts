/** Builds the Gate-ID postGoodsReceipt body using each submitted row's SAP item number. */
export function buildGrnPostPayload(
  postingDate: string,
  rows: { item?: unknown; sloc?: unknown; storageLocation?: unknown; serial?: unknown; poItem?: unknown; purchaseOrder?: unknown }[],
): Record<string, string> {
  const s = (v: unknown) => (typeof v === "string" ? v.trim() : v == null ? "" : String(v).trim());
  const locations = rows.map((r) => `${s(r.item)}:${s(r.sloc) || s(r.storageLocation)}`);
  const serials = rows.flatMap((r) => {
    const values = s(r.serial).split(",").map((v) => v.trim()).filter(Boolean);
    return values.length ? values.map((v) => `${s(r.item)}:${v}`) : [`${s(r.item)}:' '`];
  });
  // Preserve the supplied SAP blank-placeholder format, including its final space.
  const serialText = serials.join(",") + (serials[serials.length - 1]?.endsWith(":' '") ? " " : "");
  return {
    PostingDate: s(postingDate).slice(0, 10),
    StorageLocations: locations.join(","),
    Serials: serialText,
  };
}

export type GrnInputIssue = { row: number; field: "item" | "sloc" };

export function missingGrnInputs(rows: Parameters<typeof buildGrnPostPayload>[1]): GrnInputIssue[] {
  const s = (v: unknown) => v == null ? "" : String(v).trim();
  return rows.flatMap((r, row) => {
    const fields: GrnInputIssue["field"][] = [];
    if (!s(r.item)) fields.push("item");
    if (!(s(r.sloc) || s(r.storageLocation))) fields.push("sloc");
    return fields.map((field) => ({ row, field }));
  });
}
