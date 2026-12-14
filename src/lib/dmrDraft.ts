export type DraftRow = Record<string, string | number | boolean>;
import type { ReceiptType } from "./receiptEntry";

export type DmrDraft = { version: 1; id: string; apiName: string; savedAt: string; header: DraftRow; items: DraftRow[]; lowConfidence: string[]; ocrApplied: boolean };
type Store = Pick<Storage, "getItem" | "setItem" | "removeItem">;
const key = (userId: string, receiptType: ReceiptType = "DMR") => {
  if (!userId) throw new Error("Sign in before saving a draft.");
  return `${receiptType.toLowerCase()}.entryDraft.v1:${userId}`;
};
const rowValid = (value: unknown): value is DraftRow => Boolean(value && typeof value === "object" && !Array.isArray(value) &&
  Object.values(value).every((entry) => typeof entry === "string" || typeof entry === "boolean" || (typeof entry === "number" && Number.isFinite(entry))));

export function loadDmrDraft(store: Store, userId: string, receiptType: ReceiptType = "DMR"): DmrDraft | null {
  const raw = store.getItem(key(userId, receiptType));
  if (!raw) return null;
  const value: unknown = JSON.parse(raw);
  if (!value || typeof value !== "object" || !("version" in value) || value.version !== 1 ||
    !("id" in value) || typeof value.id !== "string" || !("apiName" in value) || typeof value.apiName !== "string" ||
    !("savedAt" in value) || typeof value.savedAt !== "string" || !("header" in value) || !rowValid(value.header) ||
    !("items" in value) || !Array.isArray(value.items) || !value.items.every(rowValid) ||
    !("lowConfidence" in value) || !Array.isArray(value.lowConfidence) || !value.lowConfidence.every((entry) => typeof entry === "string") ||
    !("ocrApplied" in value) || typeof value.ocrApplied !== "boolean") throw new Error("The saved draft could not be read. Delete it and save a new draft.");
  return value as DmrDraft;
}

export function saveDmrDraft(store: Store, userId: string, draft: DmrDraft, receiptType: ReceiptType = "DMR") {
  store.setItem(key(userId, receiptType), JSON.stringify({ version: 1, id: draft.id, apiName: draft.apiName, savedAt: draft.savedAt,
    header: draft.header, items: draft.items, lowConfidence: draft.lowConfidence, ocrApplied: draft.ocrApplied }));
}

export function deleteDmrDraft(store: Store, userId: string, expectedId?: string, receiptType: ReceiptType = "DMR"): boolean {
  if (expectedId && loadDmrDraft(store, userId, receiptType)?.id !== expectedId) return false;
  store.removeItem(key(userId, receiptType));
  return true;
}