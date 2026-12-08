import { FunctionsHttpError } from '@supabase/supabase-js';
import { supabase } from '@/integrations/supabase/client';
import { notifyReceiptUpdate } from './receiptUpdates';

/** Sends only the Gate ID; trusted SAP evidence is fetched and checked server-side. */
export async function verifyGrnCancellation(gateId: string): Promise<void> {
  const { data, error } = await supabase.functions.invoke('verify-grn-cancellation', { body: { gateId } });
  if (error) {
    if (error instanceof FunctionsHttpError) {
      const detail = await error.context.json().catch(() => null);
      throw new Error(detail?.error || 'SAP cancellation verification failed; reposting remains blocked.');
    }
    throw error;
  }
  if (data?.verified !== true) throw new Error(data?.error || 'SAP cancellation was not verified.');
  notifyReceiptUpdate();
}