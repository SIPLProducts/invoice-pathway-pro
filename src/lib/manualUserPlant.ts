import { supabase } from '@/integrations/supabase/client';
import type { PlantRow } from './rbac';

export function manualPlantCode(value: string): string {
  const code = value.trim();
  if (!code || code.length > 128 || /\s|[\x00-\x1f\x7f]/.test(code)) throw new Error('Enter a plant code without spaces (maximum 128 characters).');
  return code;
}

export function selectableManualPlant(plants: PlantRow[], code: string): PlantRow | undefined {
  const matches = plants.filter(p => p.code.trim().toLowerCase() === code.toLowerCase());
  if (matches.length > 1) throw new Error('Plant code is ambiguous. Review the registered plants.');
  const plant = matches[0];
  if (plant && (plant.status !== 'active' || plant.deleted_at)) throw new Error('This plant is inactive and cannot be assigned.');
  return plant;
}

/** Uses the authenticated plant-create policy; never updates or reactivates an existing plant. */
export async function registerManualUserPlant(value: string, signal: AbortSignal): Promise<PlantRow> {
  const code = manualPlantCode(value);
  const read = async () => {
    const { data, error } = await supabase.from('plants').select('*').abortSignal(signal);
    if (error) throw error;
    return selectableManualPlant(data ?? [], code);
  };
  const existing = await read();
  if (existing) return existing;
  const { data, error } = await supabase.from('plants').insert({ code, name: code, status: 'active' }).select('*').abortSignal(signal).single();
  if (error) {
    if (error.code === '23505') {
      const concurrent = await read();
      if (concurrent) return concurrent;
    }
    throw error;
  }
  if (!data) throw new Error('Plant was not returned. Refresh plants before trying again.');
  return data;
}
