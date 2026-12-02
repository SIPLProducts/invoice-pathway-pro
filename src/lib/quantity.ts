/** Quantity aliases used by the DMR forms; other numeric fields are unaffected. */
export function isQuantityField(key: string): boolean {
  return ["quantity", "qty", "goodsreceiptquantity", "grquantity", "openqty", "openquantity", "poquantity"].includes(key.replace(/_/g, "").toLowerCase());
}

/** Intermediate decimal entry may be empty while the user replaces a value. */
export function isQuantityDraft(value: string): boolean {
  return /^\d*(?:\.\d*)?$/.test(value);
}

export function isValidQuantity(value: unknown): boolean {
  if (typeof value !== "string" && typeof value !== "number") return false;
  const text = String(value).trim();
  return /^(?:\d+(?:\.\d*)?|\.\d+)$/.test(text) && Number.isFinite(Number(text)) && Number(text) >= 0;
}

export function invalidQuantityFields(row: Record<string, unknown>, fields: { key: string; required?: boolean }[]): string[] {
  return fields.filter(({ key, required }) => {
    if (!isQuantityField(key)) return false;
    const value = row[key];
    if (!required && (value == null || String(value).trim() === "")) return false;
    return !isValidQuantity(value);
  }).map(({ key }) => key);
}