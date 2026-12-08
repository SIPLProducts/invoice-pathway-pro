import { useEffect, useRef } from 'react';
import { supabase } from '@/integrations/supabase/client';

const eventName = 'receipt-workflow-updated';
const channel = typeof BroadcastChannel !== 'undefined' ? new BroadcastChannel(eventName) : null;
channel?.addEventListener('message', () => window.dispatchEvent(new Event(eventName)));
export function notifyReceiptUpdate() {
  window.dispatchEvent(new Event(eventName));
  channel?.postMessage('updated');
}
/** Shared read-only watcher: refresh other signed-in screens when approvals or postings change. */
let subscribers = 0;
let timer: ReturnType<typeof setInterval> | undefined;
let fingerprint: string | undefined;
let polling = false;
async function poll() {
  if (polling || document.visibilityState === 'hidden') return;
  polling = true;
  try {
    const results = await Promise.all(['receipt_approvals', 'receipt_postings'].map(table =>
      supabase.from(table as 'receipt_approvals' | 'receipt_postings').select('id,updated_at').order('updated_at', { ascending: false }).limit(1)));
    if (results.some(result => result.error)) return;
    const next = JSON.stringify(results.map(result => result.data));
    if (fingerprint !== undefined && fingerprint !== next) window.dispatchEvent(new Event(eventName));
    fingerprint = next;
  } catch { /* Background refresh never interrupts the current workflow. */ } finally { polling = false; }
}
export function useReceiptUpdates(refresh: () => void) {
  const callback = useRef(refresh);
  callback.current = refresh;
  useEffect(() => {
    const changed = () => callback.current();
    const focused = () => { if (document.visibilityState !== 'hidden') { changed(); void poll(); } };
    window.addEventListener(eventName, changed);
    window.addEventListener('focus', focused);
    document.addEventListener('visibilitychange', focused);
    if (subscribers++ === 0) { fingerprint = undefined; void poll(); timer = setInterval(() => void poll(), 10000); }
    return () => {
      window.removeEventListener(eventName, changed);
      window.removeEventListener('focus', focused);
      document.removeEventListener('visibilitychange', focused);
      if (--subscribers === 0) { clearInterval(timer); timer = undefined; fingerprint = undefined; }
    };
  }, []);
}
