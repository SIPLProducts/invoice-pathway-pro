import { supabase } from '@/integrations/supabase/client';
import type { Json } from '@/integrations/supabase/types';
import type { ApprovalPostingConfig } from './approvalSapPosting';

export async function loadApprovalPostingConfigs(plant: string, type: string): Promise<ApprovalPostingConfig[]> {
  const { data, error } = await supabase.rpc('get_approval_posting_configs', { _plant: plant, _type: type });
  if (error) throw error;
  if (!Array.isArray(data)) throw new Error('Posting settings are unavailable.');
  return data.map(row => {
    if (!row || typeof row !== 'object' || Array.isArray(row) || !['GRN', 'SES'].includes(String(row.posting_kind)) || !['Manual', 'Automatic'].includes(String(row.posting_mode))) throw new Error('Invalid posting settings.');
    return { posting_kind: String(row.posting_kind), posting_mode: String(row.posting_mode) };
  });
}

export async function saveApprovalPostingConfigs(plant: string, type: string, rows: ApprovalPostingConfig[]) {
  const { error } = await supabase.rpc('save_approval_posting_configs', { _plant: plant, _type: type, _rows: rows as unknown as Json });
  if (error) throw error;
}