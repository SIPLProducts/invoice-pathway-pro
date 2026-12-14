import { supabase } from '@/integrations/supabase/client';
import { toast } from 'sonner';
import type { ReceiptType } from './receiptEntry';
import type { ReceiptEvent } from './receiptWorklist';
import type { Json } from '@/integrations/supabase/types';
import { ensureReceiptType } from './receiptRegistration';
import { notifyReceiptUpdate } from './receiptUpdates';
/** Await before navigation, but never let app bookkeeping change SAP success. */
export async function recordReceiptEvent(gateId: string, event: ReceiptEvent, summary: Json = {}, type?: ReceiptType, onError?: (message: string) => void): Promise<boolean> {
  try {
    if (!gateId.trim()) throw new Error('SAP did not return a receipt identifier');
    if (type) {
      const existing = await ensureReceiptType(gateId, type);
      if (existing && event === 'created') {
        const previous = await supabase.from('receipt_events').select('id').eq('gate_id', gateId).eq('event', 'created').limit(1);
        if (previous.error) throw previous.error;
        if (previous.data?.length) { notifyReceiptUpdate(); return true; }
      }
    }
    const result = await supabase.from('receipt_events').insert({ gate_id: gateId, event, summary });
    if (result.error) throw result.error;
    notifyReceiptUpdate();
    return true;
  } catch (error) {
    const reason = error && typeof error === 'object' && 'message' in error && typeof error.message === 'string' ? error.message : 'Receipt registration failed.';
    if (onError) onError(reason);
    else toast.warning('SAP succeeded, but receipt type or history could not be recorded.', { description: reason });
    return false;
  }
}
export async function loadReceiptTypes() {
  const result: Record<string,string> = {};
  // Read all app metadata in pages; never change the configured SAP reader.
  for (let start = 0; ; start += 1000) {
    const { data, error } = await supabase.from('receipt_records').select('gate_id,receipt_type').order('gate_id').range(start, start + 999);
    if (error) throw error;
    for (const row of data ?? []) result[row.gate_id] = row.receipt_type;
    if (!data || data.length < 1000) return result;
  }
}
/** Read saved SAP activity, including server-verified cancellation evidence. */
export async function loadSapReceiptHistory(gateId: string) {
  const events = [];
  for (let start = 0; ; start += 1000) {
    const result = await supabase.from('receipt_events').select('*').eq('gate_id', gateId)
      .in('event', ['grn_posted', 'grn_cancelled', 'grn_cancellation_verified', 'ses_posted'])
      .order('created_at', { ascending: false }).order('id').range(start, start + 999);
    if (result.error) throw result.error;
    events.push(...(result.data ?? []));
    if (!result.data || result.data.length < 1000) return events;
  }
}
