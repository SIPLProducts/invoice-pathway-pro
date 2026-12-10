import { useEffect } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useGateApis } from './useGateApis';
import { useAuth } from '@/lib/auth';
import { useSapConnection } from '@/lib/sapConnection';
import { fetchPlants } from '@/lib/rbac';
import { readSapConfigured } from '@/lib/sapConfiguredRead';
import { dmrPlantPath, extractDmrPlants } from '@/lib/dmrPlants';
import { grnGateReadPath } from '@/lib/grnGateData';
import { useReceiptUpdates } from '@/lib/receiptUpdates';

export function useDmrPlants(enabled = true) {
  const { selectedApi } = useGateApis();
  const { user } = useAuth();
  const connection = useSapConnection();
  const client = useQueryClient();
  const query = useQuery({
    queryKey: ['dmr-plants', user?.id, selectedApi?.name, selectedApi?.endpoint, selectedApi?.baseUrl, selectedApi?.rowsPath, selectedApi?.rowKey, JSON.stringify(selectedApi?.responseHeaderFields), selectedApi?.middleware?.url, selectedApi?.scripts?.authUser, connection.middlewareUrl, connection.updatedAt],
    enabled: enabled && !!user && !!selectedApi,
    staleTime: 60000,
    retry: false,
    queryFn: async ({ signal }) => {
      if (!selectedApi) throw new Error('Activate Get DMR List in SAP API Settings.');
      const [rows, plants] = await Promise.all([readSapConfigured(selectedApi, grnGateReadPath(selectedApi), signal), fetchPlants()]);
      const path = dmrPlantPath(selectedApi);
      return { rows, plants, codes: extractDmrPlants(rows, path), path, rowKey: selectedApi.rowKey || 'gate_id' };
    },
  });
  const refresh = () => { void client.invalidateQueries({ queryKey: ['dmr-plants'] }); };
  useReceiptUpdates(refresh);
  useEffect(() => {
    const changed = () => { void client.invalidateQueries({ queryKey: ['dmr-plants'] }); };
    window.addEventListener('dmr-plants-changed', changed);
    return () => window.removeEventListener('dmr-plants-changed', changed);
  }, [client]);
  return { ...query, refresh, sourceError: !enabled ? '' : !selectedApi ? 'Activate Get DMR List in SAP API Settings.' : query.error?.message || '', loading: enabled && !!selectedApi && query.isPending };
}