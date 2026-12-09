import { supabase } from '@/integrations/supabase/client';
import type { Tables } from '@/integrations/supabase/types';
import { dmrPlantCommand } from './dmrPlantCommands';
export type Approval = Tables<'receipt_approvals'>;
export type ApprovalAction = 'submit' | 'approve' | 'reject' | 'resubmit';
export type ApprovalPanelMode = 'full' | 'submission';
export async function receiptActorAllowed(gate: string, level: number): Promise<boolean> {
  const { data, error } = await supabase.rpc('receipt_approval_actor_allowed', { _gate: gate, _level: level });
  if (error) throw error;
  return data === true;
}
/** Presentation only; every action is independently authorized by the server. */
export function approvalControls(approval: Approval | null, userId: string | undefined, dmrView: boolean, approvalsView: boolean, currentActor: boolean, mode: ApprovalPanelMode = 'full', cancelledGrn = false) {
  return {
    submit: !approval && dmrView,
    decide: mode === 'full' && approval?.status === 'Pending' && approvalsView && currentActor,
    resubmit: (approval?.status === 'Rejected' || (approval?.status === 'Approved' && cancelledGrn)) && approval?.submitted_by === userId && dmrView,
  };
}
export async function approvalAction(gate: string, action: ApprovalAction, plant?: string, comment = '', approval?: Approval) {
  if(action==='submit'||action==='resubmit'){
    await dmrPlantCommand({action,gateId:gate,plantId:plant,comment,expectedLevel:approval?.current_level,expectedRound:approval?.round});
    return;
  }
  const { error } = await supabase.rpc('receipt_approval_action', { _gate: gate, _action: action, _plant: plant, _comment: comment, _expected_level: approval?.current_level, _expected_round: approval?.round });
  if (error) throw error;
}
export async function loadApprovals() {
  const rows: Approval[] = [];
  for (let start = 0; ; start += 1000) {
    const { data, error } = await supabase.from('receipt_approvals').select('*').order('created_at', { ascending: false }).order('id').range(start,start+999);
    if (error) throw error;
    rows.push(...(data ?? []));
    if (!data || data.length < 1000) return rows;
  }
}
