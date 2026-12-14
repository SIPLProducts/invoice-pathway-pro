import { supabase } from '@/integrations/supabase/client';
import type { ReceiptType } from './receiptEntry';

export type PendingReceiptRegistration = { gateId: string; receiptType: ReceiptType };
export const receiptRegistrationKey = (userId: string, type: ReceiptType) => `receipt.registration.v1:${userId}:${type}`;
export function readPendingReceiptRegistration(store: Pick<Storage, 'getItem'>, userId: string, type: ReceiptType): PendingReceiptRegistration | null {
  if (!userId) return null;
  try {
    const value = JSON.parse(store.getItem(receiptRegistrationKey(userId, type)) || 'null');
    return value && typeof value.gateId === 'string' && value.receiptType === type ? { gateId: value.gateId, receiptType: type } : null;
  } catch { return null; }
}

/** Insert-only registration: existing classifications are evidence, never overwrite them. */
export async function ensureReceiptType(gateId: string, type: ReceiptType): Promise<boolean> {
  if (!gateId.trim()) throw new Error('SAP did not return a receipt identifier. Do not save to SAP again.');
  const inserted = await supabase.from('receipt_records').insert({ gate_id: gateId, receipt_type: type });
  if (!inserted.error) return false;
  if (inserted.error.code !== '23505') throw inserted.error;
  const existing = await supabase.from('receipt_records').select('receipt_type').eq('gate_id', gateId).maybeSingle();
  if (existing.error) throw existing.error;
  if (!existing.data) throw new Error('The existing receipt classification could not be verified.');
  if (existing.data.receipt_type !== type) throw new Error(`Receipt ${gateId} is already registered as ${existing.data.receipt_type}, not ${type}. Administrator review is required; do not save to SAP again.`);
  return true;
}