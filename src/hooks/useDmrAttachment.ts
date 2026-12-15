import { useBrandLoading } from "@/hooks/useBrandLoading";
import { useEffect, useRef, useState } from 'react';
import { useAuth } from '@/lib/auth';
import {
  clearInvoiceTransfer, finalizeInvoice, invoiceAttachmentError, invoicePendingKey, pendingInvoiceAttachment, removeStagedInvoice,
  setPendingInvoice, stageInvoice, transferredInvoices, type InvoiceAttachment, type PendingInvoice,
} from '@/lib/dmrAttachments';
import { invoiceFileError } from '@/lib/dmrInvoiceFileRules';
import type { ReceiptType } from '@/lib/receiptEntry';

export function useDmrAttachment(receiptTypeOrEnabled: ReceiptType | boolean, token?: string) {
  const { user } = useAuth();
  const userId = user?.id || '';
  const enabled = receiptTypeOrEnabled !== false;
  const receiptType: ReceiptType = receiptTypeOrEnabled === true || receiptTypeOrEnabled === false ? 'DMR' : receiptTypeOrEnabled;
  const key = invoicePendingKey(userId, receiptType);
  const [files, setFiles] = useState<File[]>(() => enabled ? transferredInvoices(userId, token) : []);
  const [pending, setPending] = useState<PendingInvoice | null>(() => enabled && userId ? pendingInvoiceAttachment(localStorage, userId, receiptType) : null);
  const [error, setError] = useState(''); const [busy, setBusy] = useState(false);
  useBrandLoading(busy, "Processing invoice attachments…", 10);
  const staged = useRef(new Map<File, InvoiceAttachment>()); const lock = useRef(false);
  useEffect(() => {
    setFiles(enabled ? transferredInvoices(userId, token) : []);
    setPending(enabled && userId ? pendingInvoiceAttachment(localStorage, userId, receiptType) : null);
    staged.current = new Map();
  }, [userId, enabled, token, key, receiptType]);
  const persist = (saved: PendingInvoice) => {
    setPending(saved);
    try { setPendingInvoice(localStorage, userId, saved, receiptType); }
    catch { setError(`${receiptType} saved; keep this page open until all attachments are linked.`); }
  };
  const add = async (next: File[]) => {
    if (lock.current || pending || !enabled) return;
    const problem = next.map(invoiceFileError).find(Boolean); if (problem) { setError(problem); return; }
    setError(''); clearInvoiceTransfer(token); setFiles(old => [...old, ...next]);
  };
  const remove = async (file: File) => {
    if (lock.current || pending) return;
    lock.current = true; setBusy(true); setError('');
    try { const a = staged.current.get(file); if (a) await removeStagedInvoice(a); staged.current.delete(file); clearInvoiceTransfer(token); setFiles(old => old.filter(f => f !== file)); }
    catch { setError('The previous upload could not be removed. Retry removing the invoice.'); }
    finally { lock.current = false; setBusy(false); }
  };
  const select = async (next: File | null) => {
    if (lock.current || pending) return;
    const problem = next ? invoiceFileError(next) : ''; if (problem) { setError(problem); return; }
    for (const f of files) { await remove(f); if (staged.current.has(f)) return; }
    setFiles(next ? [next] : []); clearInvoiceTransfer(token);
  };
  const prepare = async (): Promise<InvoiceAttachment | InvoiceAttachment[] | null> => {
    if (pending) throw new Error(`This ${receiptType} was already saved. Retry the attachment only.`);
    if (!enabled || !files.length) return null;
    if (!userId) throw new Error('Sign in before uploading an invoice.');
    if (lock.current) throw new Error('Invoice upload is already in progress.');
    lock.current = true; setBusy(true); setError('');
    try {
      const results: InvoiceAttachment[] = [];
      for (const file of files) { let a = staged.current.get(file); if (!a) { a = await stageInvoice(file, userId, receiptType); staged.current.set(file, a); } results.push(a); }
      return results.length === 1 ? results[0] : results;
    } catch (e) { setError(`Invoice upload failed. Retry Save ${receiptType}; nothing was sent to SAP.`); throw e; }
    finally { lock.current = false; setBusy(false); }
  };
  const markSaved = (attachments: InvoiceAttachment | InvoiceAttachment[], gateId: string) => {
    const rows = Array.isArray(attachments) ? attachments : [attachments]; const first = rows[0];
    if (!first) throw new Error('Staged invoice missing.');
    const saved: PendingInvoice = { id: first.id, gateId, ...(rows.length > 1 ? { ids: rows.map(a => a.id) } : {}) }; persist(saved); return saved;
  };
  const finish = async (saved: PendingInvoice) => {
    if (lock.current) return false;
    lock.current = true; setBusy(true); setError('');
    const remaining = [...(saved.ids ?? [saved.id])];
    try {
      while (remaining.length) { await finalizeInvoice(remaining[0], saved.gateId, receiptType); remaining.shift(); if (remaining.length) persist({ id: remaining[0], gateId: saved.gateId, ids: [...remaining] }); }
      try { localStorage.removeItem(key); } catch { /* Idempotent replay is safe. */ }
      clearInvoiceTransfer(token); setPending(null); setFiles([]); staged.current.clear(); return true;
    } catch (e) { setError(invoiceAttachmentError(e, `Retry attachments only; do not save this ${receiptType} again.`)); return false; }
    finally { lock.current = false; setBusy(false); }
  };
  const retry = async () => pending && !lock.current ? finish(pending) : false;
  return { file: enabled ? files[0] ?? null : null, files: enabled ? files : [], pending: enabled ? pending : null, error, busy, select, add, remove, prepare, markSaved, finish, retry };
}
