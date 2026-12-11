import { supabase } from '@/integrations/supabase/client';
import { newUuid } from './uuid';
import { invoiceFileError } from './dmrInvoiceFileRules';
import type { Tables } from '@/integrations/supabase/types';
export type InvoiceAttachment = Tables<'dmr_invoice_attachments'>;
export const INVOICE_BUCKET = 'dmr-invoices';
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
export async function stageInvoice(file: File, userId: string): Promise<InvoiceAttachment> {
  const problem = invoiceFileError(file);
  if (problem) throw new Error(problem);
  const id = newUuid();
  const object_path = `${userId}/${id}/invoice`;
  const saved = await supabase.from('dmr_invoice_attachments').insert({ id, uploaded_by: userId, object_path,
    file_name: file.name, mime_type: file.type, size_bytes: file.size }).select('*').single();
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
export async function finalizeInvoice(id: string, gateId: string) {
  if (!gateId.trim()) throw new Error('SAP did not return the DMR ID. Keep this page open and contact your administrator; do not save the DMR again.');
  // Recover bookkeeping only, never the SAP create. The RPC verifies receipt ownership.
  const receipt = await supabase.from('receipt_records').insert({ gate_id: gateId, receipt_type: 'DMR' });
  if (receipt.error && receipt.error.code !== '23505') throw receipt.error;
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
  const result = await supabase.storage.from(INVOICE_BUCKET).createSignedUrl(attachment.object_path, 300);
  if (result.error) throw result.error;
  return result.data.signedUrl;
}
export async function downloadInvoice(attachment: InvoiceAttachment) {
  const result = await supabase.storage.from(INVOICE_BUCKET).download(attachment.object_path);
  if (result.error) throw result.error;
  const url = URL.createObjectURL(result.data);
  const anchor = document.createElement('a');
  anchor.href = url; anchor.download = attachment.file_name; anchor.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
