import { useEffect, useState } from 'react';
import type { Approval } from '@/lib/receiptApprovals';
import { receiptActorAllowed } from '@/lib/receiptApprovals';
import type { SapApi } from '@/lib/sapApisStore';
import { buildSchemaFromApi } from '@/lib/sapApiSchemas';
import { readSapScoped } from '@/lib/sapConfiguredRead';
import { findGrnGate, grnGateReadPath } from '@/lib/grnGateData';
import { scopeKey, useUserScope } from '@/lib/userScope';

export interface ApprovalPostingStatus {
  row: Record<string, unknown> | null;
  childKey?: string;
  loading: boolean;
  error: string;
  actorAllowed: boolean;
}
const initial: ApprovalPostingStatus = { row: null, loading: true, error: '', actorAllowed: false };

/** A complete scoped GET, never a posting or verification operation. */
export function useApprovalPostingStatus(gateId: string, approval: Approval | null, apis: SapApi[], version: number): ApprovalPostingStatus {
  const workspace = useUserScope();
  const workspaceKey = scopeKey(workspace);
  const readers = apis.filter(api => api.status === 'Active' && api.method === 'GET' && /get[ _-]?dmr[ _-]?list/i.test(api.name));
  const reader = readers.length === 1 ? readers[0] : undefined;
  const [state, setState] = useState<ApprovalPostingStatus & { key?: string }>(initial);
  const key = `${gateId}:${workspaceKey}:${approval?.updated_at ?? ''}:${version}:${reader?.endpoint ?? ''}:${reader?.childKey ?? ''}`;
  useEffect(() => {
    const controller = new AbortController();
    const timeout = setTimeout(() => { controller.abort(); setState({ ...initial, loading: false, error: 'SAP status check timed out. Refresh to retry.', key }); }, 30000);
    setState({ ...initial, key });
    async function load() {
      try {
        if (!reader) throw new Error('Configure one active Get DMR List API to check SAP posting status.');
        const schema = buildSchemaFromApi(reader);
        const rows = await readSapScoped(reader, grnGateReadPath(reader, schema.childKey), controller.signal);
        const row = findGrnGate(rows, gateId, reader.keyField || reader.rowKey || schema.rowKey);
        if (!row) throw new Error('Receipt not found in the current SAP plant scope; posting is disabled.');
        const actorAllowed = approval?.status === 'Approved' ? await receiptActorAllowed(gateId, approval.role_ids.length).catch(() => false) : false;
        if (!controller.signal.aborted) setState({ row, childKey: schema.childKey, actorAllowed, loading: false, error: '', key });
      } catch (error) {
        if (!controller.signal.aborted) setState({ ...initial, loading: false, error: error instanceof Error ? error.message : 'SAP posting status could not be checked.', key });
      } finally { clearTimeout(timeout); }
    }
    void load();
    return () => { clearTimeout(timeout); controller.abort(); };
  }, [key, reader, approval?.status, approval?.role_ids.length]);
  return state.key === key ? state : initial;
}