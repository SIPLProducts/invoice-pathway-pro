import { supabase } from '@/integrations/supabase/client';
import type { Approval } from './receiptApprovals';

export interface ReceiptApprovers { gate_id: string; level: number; role_id: string; names: string[] }

export async function loadReceiptApprovers(gates: string[]): Promise<ReceiptApprovers[]> {
  const unique = [...new Set(gates)];
  const rows: ReceiptApprovers[] = [];
  for (let start = 0; start < unique.length; start += 200) {
    const { data, error } = await supabase.rpc('get_receipt_approver_names', { _gates: unique.slice(start, start + 200) });
    if (error) throw error;
    if (!Array.isArray(data)) throw new Error('Approver names could not be loaded');
    for (const value of data) {
      if (!value || typeof value !== 'object' || Array.isArray(value) || typeof value.gate_id !== 'string' || typeof value.level !== 'number' || typeof value.role_id !== 'string' || !Array.isArray(value.names) || value.names.some(name => typeof name !== 'string')) throw new Error('Approver names could not be loaded');
      rows.push({ gate_id: value.gate_id, level: value.level, role_id: value.role_id, names: value.names as string[] });
    }
  }
  return rows;
}

export function approverNames(rows: ReceiptApprovers[], approval: Approval, level = approval.current_level): string {
  const row = rows.find(x => x.gate_id === approval.gate_id && x.level === level && x.role_id === approval.role_ids[level - 1]);
  return row ? row.names.length ? row.names.join(', ') : 'No active approver assigned' : 'Approver names unavailable';
}

export function approvalLevelStatus(approval: Approval, level: number) {
  if (approval.status === 'Approved' || level < approval.current_level) return 'Completed';
  if (level === approval.current_level) return approval.status === 'Rejected' ? 'Rejected' : 'Awaiting decision';
  return 'Upcoming';
}