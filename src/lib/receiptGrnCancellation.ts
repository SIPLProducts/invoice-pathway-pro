import { FunctionsHttpError } from '@supabase/supabase-js';
import { supabase } from '@/integrations/supabase/client';
import type { Posting } from './receiptPosting';
import { scopeReady, getUserScope } from './userScope';
import { notifyReceiptUpdate } from './receiptUpdates';
async function invoke(body: Record<string, unknown>) {
  const { data, error } = await supabase.functions.invoke('cancel-receipt-grn', { body });
  if (error) {
    if (error instanceof FunctionsHttpError) {
      const details = await error.context.json().catch(() => null);
      throw new Error(details?.error || 'GRN cancellation could not proceed.');
    }
    throw error;
  }
  if (data?.error && data.ok === undefined) throw new Error(data.error);
  return data;
}
function roleId() {
  const scope = getUserScope();
  if (!scopeReady(scope)) throw new Error('Select an assigned Plant and Role before cancellation.');
  if (!scope?.role) throw new Error('Select an assigned Role.');
  return scope.role.id;
}
export async function receiptGrnCancellationAccess(gateId: string): Promise<{ allowed: boolean; reason: string }> {
  const data = await invoke({ action: 'check', gateId, roleId: roleId() });
  return { allowed: data?.allowed === true, reason: data?.reason || '' };
}
export async function cancelReceiptGrn(job: Posting, approvalRound: number | null) {
  const data = await invoke({ action: 'cancel', gateId: job.gate_id, roleId: roleId(), expectedUpdated: job.updated_at, expectedRound: approvalRound, documents: job.documents });
  notifyReceiptUpdate();
  return { ok: data?.ok === true, verified: data?.verified === true, error: String(data?.error || ''), warning: String(data?.warning || '') };
}
