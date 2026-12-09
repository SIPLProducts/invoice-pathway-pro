import { supabase } from '@/integrations/supabase/client';
import type { Json } from '@/integrations/supabase/types';
import type { RoleRow } from './rbac';

export interface ApprovalPerson { user_id?: string; name: string; sap_user_id: string }
export interface PlantApprovalPeople { role_id: string; people: ApprovalPerson[] }
export interface DecisionHistoryEntry {
  id: string; action: string; level: number; round: number; comment: string; created_at: string;
  name: string | null; sap_user_id: string | null;
}
function object(value: Json): value is { [key: string]: Json | undefined } {
  return !!value && typeof value === 'object' && !Array.isArray(value);
}
export function personLabel(person: { name: string | null; sap_user_id: string | null }): string {
  return `${person.name?.trim() || 'User name unavailable'} · SAP User ID: ${person.sap_user_id?.trim() || 'Unavailable'}`;
}
export function rolePeopleLabel(rows: PlantApprovalPeople[], roleId: string): string {
  const row = rows.find(x => x.role_id === roleId);
  return row ? row.people.length ? row.people.map(personLabel).join('; ') : 'No eligible approver assigned' : 'Approver details unavailable';
}
export function canSelectApprovalRole(role: RoleRow, rows: PlantApprovalPeople[]): boolean {
  return role.status === 'active' && !role.deleted_at && (rows.find(x => x.role_id === role.id)?.people.length ?? 0) > 0;
}
export async function loadPlantApprovalPeople(plant: string): Promise<PlantApprovalPeople[]> {
  const { data, error } = await supabase.rpc('get_plant_approval_people', { _plant: plant });
  if (error) throw error;
  if (!Array.isArray(data)) throw new Error('Approver details could not be loaded');
  return data.map(row => {
    if (!object(row) || typeof row.role_id !== 'string' || !Array.isArray(row.people)) throw new Error('Invalid approver details');
    const people = row.people.map(p => {
      if (!object(p) || typeof p.user_id !== 'string' || typeof p.name !== 'string' || typeof p.sap_user_id !== 'string') throw new Error('Invalid approver identity');
      return { user_id: p.user_id, name: p.name, sap_user_id: p.sap_user_id };
    });
    return { role_id: row.role_id, people };
  });
}
export async function loadDecisionHistory(gate: string): Promise<DecisionHistoryEntry[]> {
  const rows: DecisionHistoryEntry[] = [];
  for (let offset = 0; ; offset += 1000) {
    const { data, error } = await supabase.rpc('get_receipt_decision_history', { _gate: gate, _offset: offset });
    if (error) throw error;
    if (!Array.isArray(data)) throw new Error('Approval history could not be loaded');
    for (const row of data) {
      if (!object(row) || typeof row.id !== 'string' || typeof row.action !== 'string' || typeof row.level !== 'number' || typeof row.round !== 'number' || typeof row.comment !== 'string' || typeof row.created_at !== 'string' || !(row.name === null || typeof row.name === 'string') || !(row.sap_user_id === null || typeof row.sap_user_id === 'string')) throw new Error('Invalid approval history');
      rows.push({ id: row.id, action: row.action, level: row.level, round: row.round, comment: row.comment, created_at: row.created_at, name: typeof row.name === 'string' ? row.name : null, sap_user_id: typeof row.sap_user_id === 'string' ? row.sap_user_id : null });
    }
    if (data.length < 1000) return rows;
  }
}
export function historyComments(rows: DecisionHistoryEntry[]): DecisionHistoryEntry[] {
  return rows.filter(x => x.comment.trim().length > 0);
}