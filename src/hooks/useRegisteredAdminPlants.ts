import { useEffect } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/lib/auth';
import type { PlantRow } from '@/lib/rbac';

export async function readRegisteredAdminPlants(signal: AbortSignal): Promise<PlantRow[]> {
  const plants: PlantRow[] = [];
  for (;;) {
    const { data, error } = await supabase.from('plants').select('*').is('deleted_at', null)
      .order('code').order('id').range(plants.length, plants.length + 499).abortSignal(signal);
    if (error) throw error;
    if (!data?.length) return plants;
    plants.push(...data);
  }
}

/** Registration availability must not depend on the SAP DMR list. */
export function useRegisteredAdminPlants(enabled: boolean) {
  const { user } = useAuth();
  const client = useQueryClient();
  const query = useQuery({
    queryKey: ['registered-admin-plants', user?.id],
    enabled: enabled && !!user,
    queryFn: ({ signal }) => readRegisteredAdminPlants(signal),
    retry: false,
    refetchOnWindowFocus: false,
    refetchOnReconnect: false,
    refetchOnMount: 'always',
  });
  const refresh = () => { void client.invalidateQueries({ queryKey: ['registered-admin-plants'] }); };
  useEffect(() => {
    const changed = () => { void client.invalidateQueries({ queryKey: ['registered-admin-plants'] }); };
    window.addEventListener('dmr-plants-changed', changed);
    return () => window.removeEventListener('dmr-plants-changed', changed);
  }, [client]);
  return { plants: query.data ?? [], loading: query.isPending && enabled, error: query.error?.message ?? '', refresh };
}