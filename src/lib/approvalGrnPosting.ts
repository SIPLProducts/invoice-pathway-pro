import type { SapApi } from './sapApisStore';
import type { Approval } from './receiptApprovals';
import type { Posting } from './receiptPosting';
import { grnDataFromGate } from './grnGateData';
import { grnRequestPreflight } from './grnRequest';
import { parseEndpoint } from './sapTarget';

export function needsApprovalGrnPreparation(approval: Approval | null, config: { posting_kind: string; posting_mode: string } | null, jobs: Posting[]) {
  if (approval?.status !== 'Approved' || config?.posting_kind !== 'GRN' || config.posting_mode !== 'Automatic') return false;
  const job = jobs.find(row => row.kind === 'GRN');
  if (job?.verified_cancellation && (job.cancelled_approval_round == null || approval.round <= job.cancelled_approval_round)) return false;
  // Never recycle an uncertain/in-flight/successful request, even in a new round.
  return !job || (job.state === 'Cancelled' && !!job.verified_cancellation) || (job.state === 'NeedsPreparation') || (job.state === 'Prepared' && job.approval_round !== approval.round);
}
export function approvalGrnBody(api: SapApi, dmr: Record<string, unknown>, childKey?: string) {
  const mapped = grnDataFromGate(dmr, childKey, () => ({}));
  const result = grnRequestPreflight(api, mapped.header.postDate, mapped.rows, mapped.header);
  if (result.issues.length || !result.body) throw new Error(result.issues.join('\n') || 'DMR posting details are missing.');
  return result.body;
}
export function approvalGrnApis(apis: SapApi[]) {
  const actions = apis.filter(api => api.status === 'Active' && api.method === 'POST' && /postgoodsreceipt/i.test(api.endpoint));
  const api = actions.find(row => row.name === 'Post Mat Doc Against DMR') ?? (actions.length === 1 ? actions[0] : undefined);
  if (!api) throw new Error('Configure one unambiguous Post Mat Doc Against DMR action.');
  const service = parseEndpoint(api.endpoint)?.servicePath;
  const readers = apis.filter(row => row.status === 'Active' && row.method === 'GET' && /get[ _-]?dmr[ _-]?list/i.test(row.name) && service && parseEndpoint(row.endpoint)?.servicePath === service);
  if (readers.length !== 1) throw new Error('Configure one DMR list read on the posting service.');
  return { api, reader: readers[0] };
}
