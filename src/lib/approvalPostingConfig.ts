import { supabase } from '@/integrations/supabase/client';
import type { Json } from '@/integrations/supabase/types';
import type { ApprovalPostingConfig } from './approvalSapPosting';
import { receiptPostingTargetAllowed } from './receiptPostingTarget';

export async function loadApprovalPostingConfigs(plant: string, type: string): Promise<ApprovalPostingConfig[]> {
  const { data, error } = await supabase.rpc('get_approval_posting_configs', { _plant: plant, _type: type });
  if (error) throw error;
  if (!Array.isArray(data)) throw new Error('Posting settings are unavailable.');
  return data.map(row => {
    if (!row || typeof row !== 'object' || Array.isArray(row) || !['GRN', 'SES'].includes(String(row.posting_kind)) || !['Manual', 'Automatic'].includes(String(row.posting_mode))) throw new Error('Invalid posting settings.');
    const config = { posting_kind: String(row.posting_kind), posting_mode: String(row.posting_mode) };
    if ((row.manual_enabled !== undefined && typeof row.manual_enabled !== 'boolean') || (row.automatic_enabled !== undefined && typeof row.automatic_enabled !== 'boolean')) throw new Error('Invalid posting choices.');
    return { ...config, ...postingRouteChoices({ ...config, manual_enabled: row.manual_enabled as boolean | undefined, automatic_enabled: row.automatic_enabled as boolean | undefined }) };
  }).filter(row => receiptPostingTargetAllowed(type, row.posting_kind));
}

export async function saveApprovalPostingConfigs(plant: string, type: string, rows: ApprovalPostingConfig[]) {
  const normalized = postingConfigRows(rows);
  if (!normalized.length) throw new Error('Select at least one posting option.');
  if (normalized.some(row => !receiptPostingTargetAllowed(type, row.posting_kind))) throw new Error(`${type} supports only ${type === 'DMR' ? 'GRN' : 'SES'} posting.`);
  const { error } = await supabase.rpc('save_approval_posting_configs', { _plant: plant, _type: type, _rows: normalized as unknown as Json });
  if (error) throw error;
}

/** Manual represents the existing manual screens, not a new SAP target. */
export function postingConfigRows(rows: ApprovalPostingConfig[]): ApprovalPostingConfig[] {
  const targets = new Set<string>();
  return rows.filter(row => {
    if (!['Manual', 'Automatic'].includes(row.posting_mode)) throw new Error('Select a valid posting mode.');
    if (row.posting_kind === 'Manual') {
      if (row.posting_mode !== 'Manual') throw new Error('Manual screens cannot post automatically. Select GRN or SES.');
      return false;
    }
    if (!['GRN', 'SES'].includes(row.posting_kind)) throw new Error('Select Manual, GRN or SES for each row.');
    if (targets.has(row.posting_kind)) throw new Error(`Only one ${row.posting_kind} row is allowed.`);
    targets.add(row.posting_kind);
    return true;
  }).map(row => {
    const choices = postingRouteChoices(row);
    if (!choices.manual_enabled && !choices.automatic_enabled) throw new Error(`Select Manual or Automatic for ${row.posting_kind}.`);
    return { posting_kind: row.posting_kind, posting_mode: choices.automatic_enabled ? 'Automatic' : 'Manual', ...choices };
  });
}
/** Older Automatic settings retain both routes; a dispatch still has one explicit mode. */
export function postingRouteChoices(row?: ApprovalPostingConfig) {
  return { manual_enabled: row?.manual_enabled ?? true, automatic_enabled: row?.automatic_enabled ?? (row?.posting_mode === 'Automatic') };
}
export function setPostingRoute(row: ApprovalPostingConfig, route: 'manual_enabled' | 'automatic_enabled', enabled: boolean): ApprovalPostingConfig {
  const choices = { ...postingRouteChoices(row), [route]: enabled };
  return { posting_kind: row.posting_kind, posting_mode: choices.automatic_enabled ? 'Automatic' : 'Manual', ...choices };
}
