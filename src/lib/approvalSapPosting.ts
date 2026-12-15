import type { Approval } from './receiptApprovals';
import type { Posting, PostingKind } from './receiptPosting';
import type { SapApi } from './sapApisStore';
import { approvalGrnBody } from './approvalGrnPosting';
import { buildSesPostRequest, localSapDate, SES_POST_API } from './sesPostRequest';
import { parseEndpoint } from './sapTarget';
import { getPath } from './getPath';
import { receiptPostingTargetAllowed } from './receiptPostingTarget';

export type ApprovalPostingConfig = { posting_kind: string; posting_mode: string; manual_enabled?: boolean; automatic_enabled?: boolean };

export function automaticApprovalTargets(approval: Approval | null, configs: ApprovalPostingConfig[]): PostingKind[] {
  return (['GRN', 'SES'] as const).filter(kind => configs.some(config => automaticApprovalTarget(approval, config) === kind));
}

/** Receipt type limits targets; the plant still controls manual/automatic mode. */
export function automaticApprovalTarget(approval: Approval | null, config: ApprovalPostingConfig | null): PostingKind | null {
  if (approval?.status !== 'Approved' || !config || !(config.automatic_enabled ?? (config.posting_mode === 'Automatic'))) return null;
  if (!receiptPostingTargetAllowed(approval.receipt_type, config.posting_kind)) return null;
  return config.posting_kind === 'GRN' || config.posting_kind === 'SES' ? config.posting_kind : null;
}

export function needsApprovalSapPreparation(approval: Approval | null, config: ApprovalPostingConfig | null, jobs: Posting[]): boolean {
  const kind = automaticApprovalTarget(approval, config);
  if (!kind || !approval) return false;
  const job = jobs.find(row => row.kind === kind);
  if (!job) return true;
  if (job.verified_cancellation && (job.cancelled_approval_round == null || approval.round <= job.cancelled_approval_round)) return false;
  if (job.state === 'Prepared') return job.mode !== 'Automatic' || job.approval_round !== approval.round;
  return job.state === 'NeedsPreparation' || (kind === 'GRN' && job.state === 'Cancelled' && !!job.verified_cancellation);
}

export function approvalSapApis(apis: SapApi[], kind: PostingKind) {
  const pattern = kind === 'GRN' ? /postgoodsreceipt/i : /postserviceentrysheet/i;
  const name = kind === 'GRN' ? 'Post Mat Doc Against DMR' : SES_POST_API;
  const actions = apis.filter(api => api.status === 'Active' && api.method === 'POST' && pattern.test(api.endpoint));
  const api = actions.find(row => row.name === name) ?? (actions.length === 1 ? actions[0] : undefined);
  if (!api) throw new Error(`Configure one unambiguous ${name} action.`);
  const service = parseEndpoint(api.endpoint)?.servicePath;
  const readers = apis.filter(row => row.status === 'Active' && row.method === 'GET' && /get[ _-]?dmr[ _-]?list/i.test(row.name) && service && parseEndpoint(row.endpoint)?.servicePath === service);
  if (readers.length !== 1) throw new Error('Configure one DMR list read on the posting service.');
  return { api, reader: readers[0] };
}

export function savedSesPerformanceDate(jobs: Pick<Posting, 'kind' | 'request_body'>[]): string {
  const body = jobs.find(job => job.kind === 'SES')?.request_body;
  if (!body || typeof body !== 'object' || Array.isArray(body)) return '';
  return typeof body.PerformanceDate === 'string' ? body.PerformanceDate.trim() : '';
}

export function approvalSapBody(kind: PostingKind, api: SapApi, dmr: Record<string, unknown>, childKey: string | undefined, performanceDate: string, now = new Date()) {
  if (kind === 'GRN') return approvalGrnBody(api, dmr, childKey);
  const items = childKey ? getPath(dmr, childKey) : undefined;
  const rows = Array.isArray(items) ? items : items && typeof items === 'object' && 'results' in items && Array.isArray(items.results) ? items.results : [];
  if (!/^\d{4}-\d{2}-\d{2}$/.test(performanceDate) || Number.isNaN(Date.parse(`${performanceDate}T00:00:00Z`)) || new Date(`${performanceDate}T00:00:00Z`).toISOString().slice(0, 10) !== performanceDate) {
    throw new Error('Select a valid shared Performance Date before automatic SES posting.');
  }
  // Build the same exact two-field request as Service Entry; never copy template dates.
  return buildSesPostRequest({ items: rows.map(() => ({ performanceDate })) }, now);
}

export function automaticPostingBlock(approval: Approval | null, config: ApprovalPostingConfig | null, jobs: Posting[]): string | null {
  const kind = automaticApprovalTarget(approval, config);
  if (!kind || !approval) return null;
  const job = jobs.find(row => row.kind === kind);
  if (!job) return null;
  if (job.state === 'Posted') return null;
  if (job.state === 'Uncertain' || job.state === 'InFlight') return 'An earlier SAP request is awaiting verification. No automatic retry will be sent; an administrator must verify the SAP outcome first.';
  if (job.verified_cancellation && (job.cancelled_approval_round == null || approval.round <= job.cancelled_approval_round)) return 'This GRN was cancelled. Verify the cancellation and complete a fresh approval round before automatic reposting.';
  if (job.state === 'Cancelled' && !job.verified_cancellation) return 'Verify the SAP cancellation before reposting this receipt.';
  if (kind === 'SES' && job.state === 'Prepared' && job.mode === 'Automatic' && job.request_body && typeof job.request_body === 'object' && !Array.isArray(job.request_body) && job.request_body.PostingDate !== localSapDate()) return 'The prepared SES Posting Date is no longer today. Prepare the request again in Service Entry with the selected Performance Date.';
  return null;
}