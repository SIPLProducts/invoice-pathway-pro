import { useEffect, useRef, useState } from 'react';
import { useAuth } from '@/lib/auth';
import { clearInvoiceTransfer, finalizeInvoice, removeStagedInvoice, stageInvoice, transferredInvoice, type InvoiceAttachment } from '@/lib/dmrAttachments';
import { invoiceFileError } from '@/lib/dmrInvoiceFileRules';

type Pending = { id: string; gateId: string };
function readPending(key: string): Pending | null {
  try {
    const parsed: unknown = JSON.parse(localStorage.getItem(key) || 'null');
    if (parsed && typeof parsed === 'object' && 'id' in parsed && 'gateId' in parsed && typeof parsed.id === 'string' && typeof parsed.gateId === 'string') return { id: parsed.id, gateId: parsed.gateId };
  } catch { /* Storage can be unavailable. The current page still prevents reposting. */ }
  return null;
}
export function useDmrAttachment(enabled: boolean, token?: string) {
  const { user } = useAuth();
  const userId = user?.id || '';
  const key = `dmr.invoicePending.v1:${userId}`;
  const [file, setFile] = useState<File | null>(() => enabled ? transferredInvoice(userId, token) : null);
  const [pending, setPending] = useState<Pending | null>(() => enabled && userId ? readPending(key) : null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const staged = useRef<InvoiceAttachment | null>(null);
  const stagedFile = useRef<File | null>(null);
  const lock = useRef(false);
  useEffect(() => {
    setFile(enabled ? transferredInvoice(userId, token) : null);
    setPending(enabled && userId ? readPending(key) : null);
    staged.current = null; stagedFile.current = null;
  }, [userId, enabled, token, key]);
  const select = async (next: File | null) => {
    if (lock.current || pending) return;
    const problem = next ? invoiceFileError(next) : '';
    if (problem) { setError(problem); return; }
    setError('');
    if (staged.current) {
      lock.current = true; setBusy(true);
      try { await removeStagedInvoice(staged.current); staged.current = null; stagedFile.current = null; }
      catch { setError('The previous upload could not be removed. Retry replacing the invoice.'); return; }
      finally { lock.current = false; setBusy(false); }
    }
    clearInvoiceTransfer(token); setFile(next);
  };
  const prepare = async () => {
    if (!enabled || !file) return null;
    if (pending) throw new Error('This DMR was already saved. Retry the attachment only.');
    if (!userId) throw new Error('Sign in before uploading an invoice.');
    if (staged.current && stagedFile.current === file) return staged.current;
    lock.current = true; setBusy(true); setError('');
    try { const result = await stageInvoice(file, userId); staged.current = result; stagedFile.current = file; return result; }
    catch (e) { setError('Invoice upload failed. Retry Save DMR; nothing was sent to SAP.'); throw e; }
    finally { lock.current = false; setBusy(false); }
  };
  const markSaved = (attachment: InvoiceAttachment, gateId: string) => {
    const saved = { id: attachment.id, gateId };
    setPending(saved);
    try { localStorage.setItem(key, JSON.stringify(saved)); }
    catch { setError('DMR saved; keep this page open until its attachment is linked.'); }
    return saved;
  };
  const finish = async (saved: Pending) => {
    lock.current = true; setBusy(true); setError('');
    try {
      await finalizeInvoice(saved.id, saved.gateId);
      try { localStorage.removeItem(key); } catch { /* The idempotent retry remains safe. */ }
      clearInvoiceTransfer(token); setPending(null); setFile(null); staged.current = null; stagedFile.current = null;
      return true;
    } catch (e) { setError(e instanceof Error ? e.message : 'The invoice could not be linked. Retry the attachment only; do not save this DMR again.'); return false; }
    finally { lock.current = false; setBusy(false); }
  };
  const retry = async () => pending && !lock.current ? finish(pending) : false;
  return { file: enabled ? file : null, pending: enabled ? pending : null, error, busy, select, prepare, markSaved, finish, retry };
}
