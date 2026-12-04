export const RECEIPT_TYPES = [
  { id: "DMR", name: "Daily Material Receipt" },
  { id: "DSR", name: "Daily Service Entry" },
  { id: "DER", name: "Daily Expenses Entry" },
] as const;

export type ReceiptType = typeof RECEIPT_TYPES[number]["id"];
type Row = Record<string, string | number | boolean>;

export function receiptTypeFromState(state: unknown): ReceiptType {
  const type = state && typeof state === "object" && "receiptType" in state ? state.receiptType : undefined;
  return type === "DSR" || type === "DER" ? type : "DMR";
}

/** Compare form values with configured defaults, not schema arrival or key order. */
export function receiptEntryDirty(header: Row, items: Row[], headerDefaults: Row, itemDefaults: Row, hasItems: boolean) {
  const changed = (row: Row, defaults: Row) =>
    [...new Set([...Object.keys(row), ...Object.keys(defaults)])].some((key) =>
      String(row[key] ?? defaults[key] ?? "") !== String(defaults[key] ?? ""));
  if (changed(header, headerDefaults)) return true;
  // Saved field definitions can arrive after mount, leaving an untouched form with no row yet.
  if (items.length > (hasItems ? 1 : 0)) return true;
  return items.some((row) => changed(row, itemDefaults));
}

export function receiptSwitchNeedsConfirmation(current: ReceiptType, next: ReceiptType, dirty: boolean) {
  return current !== next && dirty;
}