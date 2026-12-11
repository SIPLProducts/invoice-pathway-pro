import { FunctionsHttpError } from '@supabase/supabase-js';
import { supabase } from '@/integrations/supabase/client';
import { getUserScope } from './userScope';
import { notifyReceiptUpdate } from './receiptUpdates';

/** Sends only the Gate ID; trusted SAP evidence is fetched and checked server-side. */
export function cancellationMessage(reason: string) {
  if (reason.includes('unambiguous reversal')) return { kind: 'unconfirmed' as const, summary: 'Cancellation not confirmed; reposting blocked.', details: 'SAP did not return exactly one cancellation document linked to the original Material Document and year. The evidence may be missing or conflicting; this does not prove the GRN is still active.' };
  if (reason.includes('active or conflicting')) return { kind: 'conflicting' as const, summary: 'SAP shows an active or conflicting GRN; reposting blocked.', details: 'SAP document evidence is not safe for reposting. Review the original GRN and any reversal documents in SAP.' };
  return { kind: 'unavailable' as const, summary: 'Could not check SAP cancellation.', details: 'SAP cancellation could not be confirmed. Reposting stays blocked; this check has not cancelled or posted anything.' };
}
export async function verifyGrnCancellation(gateId: string): Promise<void> {
  const { data, error } = await supabase.functions.invoke('verify-grn-cancellation', { body: { gateId, ...(getUserScope()?.role?.id ? { roleId: getUserScope()?.role?.id } : {}) } });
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