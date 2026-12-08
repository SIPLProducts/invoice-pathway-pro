import { FunctionsHttpError } from '@supabase/supabase-js';
import { supabase } from '@/integrations/supabase/client';

export type DmrRegistrationPreview = { previewId: string; count: number; gateIds: string[] };
export async function registrationCommand(body: { action: 'preview' } | { action: 'register'; previewId: string }) {
  const { data, error } = await supabase.functions.invoke('register-existing-dmrs', { body });
  if (error) {
    if (error instanceof FunctionsHttpError) {
      const detail = await error.context.json().catch(() => null);
      throw new Error(detail?.error || 'DMR registration could not be verified.');
    }
    throw error;
  }
  if (data?.error) throw new Error(data.error);
  if (body.action === 'preview') {
    if (!data || typeof data.previewId !== 'string' || !Number.isInteger(data.count) || data.count < 0 || !Array.isArray(data.gateIds) || data.gateIds.length !== data.count || data.gateIds.some((id: unknown) => typeof id !== 'string' || !/^[A-Za-z0-9_-]{1,64}$/.test(id)) || new Set(data.gateIds).size !== data.count) throw new Error('No confirmed registration preview was returned.');
  } else if (!data || !Number.isInteger(data.registered) || data.registered < 0) throw new Error('No confirmed registration result was returned. Refresh before trying again.');
  return data;
}