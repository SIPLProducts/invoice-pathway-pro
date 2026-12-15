import { useBrandLoading } from "@/hooks/useBrandLoading";
import { useRef, useState } from 'react';
import { recordReceiptEvent } from '@/lib/receiptHistory';
import { readPendingReceiptRegistration, receiptRegistrationKey, type PendingReceiptRegistration } from '@/lib/receiptRegistration';
import type { ReceiptType } from '@/lib/receiptEntry';
import { alertError } from '@/lib/alerts';

/** SAP-success recovery contains identifiers only and never invokes the SAP transport. */
export function useReceiptRegistration(userId: string, receiptType: ReceiptType) {
  const [pending, setPending] = useState(() => readPendingReceiptRegistration(localStorage, userId, receiptType));
  const [busy, setBusy] = useState(false);
  useBrandLoading(busy, "Recording saved receipt…", 10);
  const [storageError, setStorageError] = useState('');
  const lock = useRef(false);
  const markSaved = (gateId: string) => {
    const saved: PendingReceiptRegistration = { gateId, receiptType };
    setPending(saved);
    try { if (userId) localStorage.setItem(receiptRegistrationKey(userId, receiptType), JSON.stringify(saved)); }
    catch { setStorageError('Keep this page open: browser recovery could not be saved. Do not save to SAP again.'); }
    return saved;
  };
  const finish = async (saved: PendingReceiptRegistration) => {
    if (lock.current || saved.receiptType !== receiptType) return false;
    lock.current = true; setBusy(true);
    try {
      let reason = '';
      const recorded = await recordReceiptEvent(saved.gateId, 'created', { type: saved.receiptType }, saved.receiptType, message => { reason = message; });
      if (!recorded) {
        await alertError('SAP saved; registration pending', [
          { label: 'Gate ID', value: saved.gateId },
          { label: 'Selected type', value: saved.receiptType },
          { label: 'Issue', value: reason || 'Receipt type or history could not be recorded.' },
          { label: 'Next step', value: 'Do not save again. Resolve any type conflict in Change DMR, then retry registration only. Discarding this form cannot delete the SAP receipt.' },
        ]);
        return false;
      }
      try { if (userId) localStorage.removeItem(receiptRegistrationKey(userId, receiptType)); }
      catch { setStorageError('Registration succeeded, but browser recovery could not be cleared. Keep this page open.'); return false; }
      setPending(null); setStorageError(''); return true;
    } finally { lock.current = false; setBusy(false); }
  };
  return { pending, busy, storageError, markSaved, finish, retry: () => pending ? finish(pending) : Promise.resolve(false) };
}