import { supabase } from '@/integrations/supabase/client';
import { newUuid } from './uuid';
import { invoiceFileError } from './dmrInvoiceFileRules';
import type { Tables } from '@/integrations/supabase/types';
import type { ReceiptType } from './receiptEntry';
import { ensureReceiptType } from './receiptRegistration';
export type InvoiceAttachment = Tables<'dmr_invoice_attachments'>;
export type PendingInvoice = { id: string; gateId: string; ids?: string[] };
export const INVOICE_BUCKET = 'dmr-invoices';
/** API errors may be plain objects; preserve their reason without serializing the response. */
export function invoiceAttachmentError(error: unknown, fallback: string): string {
  if (error && typeof error === 'object' && 'message' in error && typeof error.message === 'string' && error.message.trim()) {
    const code = 'code' in error && typeof error.code === 'string' ? error.code : '';
    return `${error.message.trim()}${code ? ` (${code})` : ''}`;
  }
  return fallback;
}
const transfers = new Map<string, { userId: string; files: File[] }>();
export function transferInvoice(userId: string, file: File | File[]): string {
  transfers.clear();
  const token = newUuid();
  transfers.set(token, { userId, files: Array.isArray(file) ? [...file] : [file] });
  return token;
}
export function transferredInvoice(userId: string, token?: string): File | null {
  if (!token) return null;
  const staged = transfers.get(token);
  return staged?.userId === userId ? staged.files[0] ?? null : null;
}
export function transferredInvoices(userId: string, token?: string): File[] {
  const staged = token ? transfers.get(token) : undefined;
  return staged?.userId === userId ? [...staged.files] : [];
}
export function clearInvoiceTransfer(token?: string) { if (token) transfers.delete(token); }
export const invoicePendingKey = (userId: string, receiptType: ReceiptType = 'DMR') => `${receiptType.toLowerCase()}.invoicePending.v1:${userId}`;
export function pendingInvoiceAttachment(store: Pick<Storage, 'getItem'>, userId: string, receiptType: ReceiptType = 'DMR'): PendingInvoice | null {
  try {
    const value: unknown = JSON.parse(store.getItem(invoicePendingKey(userId, receiptType)) || 'null');
    if (value && typeof value === 'object' && 'id' in value && 'gateId' in value && typeof value.id === 'string' && typeof value.gateId === 'string') {
      const ids = 'ids' in value && Array.isArray(value.ids) && value.ids.every(id => typeof id === 'string') ? value.ids : undefined;
      return { id: value.id, gateId: value.gateId, ...(ids ? { ids } : {}) };
    }
  } catch { /* An unreadable recovery value must not become an attachment. */ }
  return null;
}
export function setPendingInvoice(store: Pick<Storage, 'setItem'>, userId: string, pending: PendingInvoice, receiptType: ReceiptType = 'DMR') {
  store.setItem(invoicePendingKey(userId, receiptType), JSON.stringify(pending));
}
export function movePendingInvoiceType(store: Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>, userId: string, from: ReceiptType, to: ReceiptType) {
  if (from === to || pendingInvoiceAttachment(store, userId, to)) return;
  const pending = pendingInvoiceAttachment(store, userId, from);
  if (!pending) return;
  setPendingInvoice(store, userId, pending, to);
  store.removeItem(invoicePendingKey(userId, from));
}
export async function stageInvoice(file: File, userId: string, receiptType: ReceiptType = 'DMR'): Promise<InvoiceAttachment> {
  const problem = invoiceFileError(file);
  if (problem) throw new Error(problem);
  const id = newUuid();
  const object_path = `${userId}/${id}/invoice`;
  const saved = await supabase.from('dmr_invoice_attachments').insert({ id, uploaded_by: userId, object_path,
    file_name: file.name, mime_type: file.type, size_bytes: file.size, receipt_type: receiptType }).select('*').single();
  if (saved.error) throw saved.error;
  const upload = await supabase.storage.from(INVOICE_BUCKET).upload(object_path, file, { contentType: file.type, upsert: false });
  if (upload.error) {
    // A timed-out upload may have reached storage. Remove the object before its metadata.
    const removed = await supabase.storage.from(INVOICE_BUCKET).remove([object_path]);
    if (!removed.error) await supabase.from('dmr_invoice_attachments').delete().eq('id', id);
    throw upload.error;
  }
  return saved.data;
}
export async function removeStagedInvoice(staged: InvoiceAttachment) {
  const removed = await supabase.storage.from(INVOICE_BUCKET).remove([staged.object_path]);
  if (removed.error) throw removed.error;
  const result = await supabase.from('dmr_invoice_attachments').delete().eq('id', staged.id).is('gate_id', null);
  if (result.error) throw result.error;
}
export async function finalizeInvoice(id: string, gateId: string, receiptType: ReceiptType = 'DMR') {
  if (!gateId.trim()) throw new Error(`SAP did not return the ${receiptType} ID. Keep this page open and contact your administrator; do not save the ${receiptType} again.`);
  // Recover bookkeeping only, never the SAP create. The RPC verifies receipt ownership and type.
  await ensureReceiptType(gateId, receiptType);
  const result = await supabase.rpc('finalize_dmr_invoice_attachment', { _attachment: id, _gate: gateId });
  if (result.error) throw result.error;
  return result.data;
}
export async function loadInvoiceAttachments(gateId: string) {
  const rows: InvoiceAttachment[] = [];
  for (let offset = 0; ; offset += 1000) {
    const result = await supabase.from('dmr_invoice_attachments').select('*').eq('gate_id', gateId)
      .order('created_at', { ascending: false }).order('id').range(offset, offset + 999);
    if (result.error) throw result.error;
    rows.push(...(result.data ?? []));
    if (!result.data || result.data.length < 1000) return rows;
  }
}
export async function invoiceViewUrl(attachment: InvoiceAttachment) {
  // Fetch privately rather than navigating to a same-origin storage route.
  const result = await supabase.storage.from(INVOICE_BUCKET).download(attachment.object_path);
  if (result.error) throw result.error;
  if (!result.data) throw new Error('Invoice file was not returned.');
  const problem = invoiceFileError({ name: attachment.file_name, size: result.data.size, type: result.data.type });
  if (problem) throw new Error(problem);
  return URL.createObjectURL(result.data);
}
export async function downloadInvoice(attachment: InvoiceAttachment) {
  const result = await supabase.storage.from(INVOICE_BUCKET).download(attachment.object_path);
  if (result.error) throw result.error;
  const url = URL.createObjectURL(result.data);
  const anchor = document.createElement('a');
  anchor.href = url; anchor.download = attachment.file_name; anchor.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
