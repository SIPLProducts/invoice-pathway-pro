import { FunctionsHttpError } from '@supabase/supabase-js';
import { supabase } from '@/integrations/supabase/client';

export async function dmrPlantCommand(body: Record<string, unknown>) {
  const { data, error } = await supabase.functions.invoke('dmr-plants', { body });
  if (error) {
    if (error instanceof FunctionsHttpError) {
      const detail = await error.context.json().catch(() => null);
      throw new Error(detail?.error || 'DMR plants could not be verified.');
    }
    throw error;
  }
  if (data?.error) throw new Error(data.error);
  if (!data || (body.action === 'sync' ? typeof data.registered !== 'number' : !data.approvalId)) throw new Error('DMR plant request did not return a confirmed result.');
  return data;
}