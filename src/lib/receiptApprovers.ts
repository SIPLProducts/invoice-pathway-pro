import { supabase } from '@/integrations/supabase/client';
import type { Approval } from './receiptApprovals';

export interface ReceiptApproverPerson { name: string | null; sap_user_id: string | null }
export interface ReceiptApprovers { gate_id: string; level: number; role_id: string; names: string[]; people?: ReceiptApproverPerson[] }

export function receiptApproverRows(rows: ReceiptApprovers[], approval: Approval) {
  return approval.role_ids.flatMap((role, index) => {
    const level = index + 1;
    const row = rows.find(x => x.gate_id === approval.gate_id && x.level === level && x.role_id === role);
    const people = row?.people;
    const current = approval.status === 'Pending' && approval.current_level === level;
    const status = approvalLevelStatus(approval, level);
    if (people?.length) return people.map(person => ({ level, current, status, name: person.name || 'Name unavailable', userId: person.sap_user_id || 'Unavailable' }));
    if (!people && row?.names.length) return row.names.map(name => ({ level, current, status, name, userId: 'Unavailable' }));
    return [{ level, current, status, name: row ? approval.approver_user_ids ? 'Selected approver unavailable' : 'No active approver assigned' : 'Approver details unavailable', userId: '—' }];
  });
}

export async function loadReceiptApprovers(gates: string[]): Promise<ReceiptApprovers[]> {
  const unique = [...new Set(gates)];
  const rows: ReceiptApprovers[] = [];
  for (let start = 0; start < unique.length; start += 200) {
    const { data, error } = await supabase.rpc('get_receipt_approver_names', { _gates: unique.slice(start, start + 200) });
    if (error) throw error;
    if (!Array.isArray(data)) throw new Error('Approver names could not be loaded');
    for (const value of data) {
      if (!value || typeof value !== 'object' || Array.isArray(value) || typeof value.gate_id !== 'string' || typeof value.level !== 'number' || typeof value.role_id !== 'string' || !Array.isArray(value.names) || value.names.some(name => typeof name !== 'string')) throw new Error('Approver names could not be loaded');
      const people: ReceiptApproverPerson[] | undefined = value.people === undefined ? undefined : Array.isArray(value.people) ? value.people.map(person => {
        if (!person || typeof person !== 'object' || Array.isArray(person) || !(person.name === null || typeof person.name === 'string') || !(person.sap_user_id === null || typeof person.sap_user_id === 'string')) throw new Error('Approver identities could not be loaded');
        return { name: typeof person.name === 'string' ? person.name : null, sap_user_id: typeof person.sap_user_id === 'string' ? person.sap_user_id : null };
      }) : undefined;
      if (value.people !== undefined && !people) throw new Error('Approver identities could not be loaded');
      rows.push({ gate_id: value.gate_id, level: value.level, role_id: value.role_id, names: value.names as string[], people });
    }
  }
  return rows;
}

export function approverNames(rows: ReceiptApprovers[], approval: Approval, level = approval.current_level): string {
  const row = rows.find(x => x.gate_id === approval.gate_id && x.level === level && x.role_id === approval.role_ids[level - 1]);
  return row ? row.names.length ? row.names.join(', ') : 'No active approver assigned' : 'Approver names unavailable';
}

export function approverIdentityLabel(rows: ReceiptApprovers[], approval: Approval, level = approval.current_level): string {
  return receiptApproverRows(rows, approval).filter(x => x.level === level)
    .map(x => x.userId === '—' ? x.name : `${x.userId} · ${x.name}`).join('; ');
}

export function approvalLevelStatus(approval: Approval, level: number) {
  if (approval.status === 'Approved' || level < approval.current_level) return 'Completed';
  if (level === approval.current_level) return approval.status === 'Rejected' ? 'Rejected' : 'Awaiting decision';
  return 'Upcoming';
}