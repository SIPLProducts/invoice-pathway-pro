import { useEffect, useRef, useState } from 'react';
import { useAuth } from '@/lib/auth';
import { clearInvoiceTransfer, finalizeInvoice, removeStagedInvoice, stageInvoice, transferredInvoices, type InvoiceAttachment } from '@/lib/dmrAttachments';
import { invoiceFileError } from '@/lib/dmrInvoiceFileRules';
type Pending = { id: string; gateId: string; ids?: string[] };
function readPending(key: string): Pending | null {
  try {
    const p: unknown = JSON.parse(localStorage.getItem(key) || 'null');
    if (p && typeof p === 'object' && 'id' in p && 'gateId' in p && typeof p.id === 'string' && typeof p.gateId === 'string') {
      const ids = 'ids' in p && Array.isArray(p.ids) && p.ids.every(id => typeof id === 'string') ? p.ids : undefined;
      return { id: p.id, gateId: p.gateId, ...(ids ? { ids } : {}) };
    }
  } catch { /* Current-page lock remains available. */ }
  return null;
}
export function useDmrAttachment(enabled: boolean, token?: string) {
  const { user } = useAuth(); const userId = user?.id || ''; const key = `dmr.invoicePending.v1:${userId}`;
  const [files, setFiles] = useState<File[]>(() => enabled ? transferredInvoices(userId, token) : []);
  const [pending, setPending] = useState<Pending | null>(() => enabled && userId ? readPending(key) : null);
  const [error, setError] = useState(''); const [busy, setBusy] = useState(false);
  const staged = useRef(new Map<File, InvoiceAttachment>()); const lock = useRef(false);
  useEffect(() => { setFiles(enabled ? transferredInvoices(userId, token) : []); setPending(enabled && userId ? readPending(key) : null); staged.current = new Map(); }, [userId, enabled, token, key]);
  const persist = (saved: Pending) => { setPending(saved); try { localStorage.setItem(key, JSON.stringify(saved)); } catch { setError('DMR saved; keep this page open until all attachments are linked.'); } };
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
    if (pending) throw new Error('This DMR was already saved. Retry the attachment only.');
    if (!enabled || !files.length) return null;
    if (!userId) throw new Error('Sign in before uploading an invoice.');
    if (lock.current) throw new Error('Invoice upload is already in progress.');
    lock.current = true; setBusy(true); setError('');
    try {
      const results: InvoiceAttachment[] = [];
      for (const file of files) { let a = staged.current.get(file); if (!a) { a = await stageInvoice(file, userId); staged.current.set(file, a); } results.push(a); }
      return results.length === 1 ? results[0] : results;
    } catch (e) { setError('Invoice upload failed. Retry Save DMR; nothing was sent to SAP.'); throw e; }
    finally { lock.current = false; setBusy(false); }
  };
  const markSaved = (attachments: InvoiceAttachment | InvoiceAttachment[], gateId: string) => {
    const rows = Array.isArray(attachments) ? attachments : [attachments]; const first = rows[0];
    if (!first) throw new Error('Staged invoice missing.');
    const saved: Pending = { id: first.id, gateId, ...(rows.length > 1 ? { ids: rows.map(a => a.id) } : {}) }; persist(saved); return saved;
  };
  const finish = async (saved: Pending) => {
    if (lock.current) return false;
    lock.current = true; setBusy(true); setError('');
    const remaining = [...(saved.ids ?? [saved.id])];
    try {
      while (remaining.length) { await finalizeInvoice(remaining[0], saved.gateId); remaining.shift(); if (remaining.length) persist({ id: remaining[0], gateId: saved.gateId, ids: [...remaining] }); }
      try { localStorage.removeItem(key); } catch { /* Idempotent replay is safe. */ }
      clearInvoiceTransfer(token); setPending(null); setFiles([]); staged.current.clear(); return true;
    } catch (e) { setError(e instanceof Error ? e.message : 'Retry attachments only; do not save this DMR again.'); return false; }
    finally { lock.current = false; setBusy(false); }
  };
  const retry = async () => pending && !lock.current ? finish(pending) : false;
  return { file: enabled ? files[0] ?? null : null, files: enabled ? files : [], pending: enabled ? pending : null, error, busy, select, add, remove, prepare, markSaved, finish, retry };
}
