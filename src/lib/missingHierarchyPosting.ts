import { sapReceiptPosted } from './approvalPostingStatus';
import type { Posting } from './receiptPosting';

/** Guidance only: the posting screen and server revalidate every actual write. */
export function missingHierarchyPosting(type: string, gateId: string, row: Record<string, unknown> | null,
  jobs: Pick<Posting, 'kind' | 'state' | 'verified_cancellation'>[], approvalStatus: string | undefined, permitted: boolean) {
  const kind = type === 'DMR' ? 'GRN' : type === 'DSR' ? 'SES' : null;
  if (!kind) return { reason: 'Use the configured posting target for this receipt type.', path: null };
  if (!row || !gateId) return { reason: 'Verify the receipt and its SAP plant before posting.', path: null };
  if (approvalStatus) return { reason: approvalStatus === 'Approved' ? 'Review the existing approval and SAP posting status in Approvals.' : 'Complete the current approval round before posting.', path: null };
  if (sapReceiptPosted(row, kind) || jobs.some(job => job.kind === kind && job.state === 'Posted'))
    return { reason: 'This receipt is already posted; another posting is not allowed.', path: null };
  if (jobs.some(job => ['InFlight', 'Uncertain'].includes(job.state)))
    return { reason: 'Verify the active or unconfirmed SAP attempt before posting.', path: null };
  if (jobs.some(job => job.state === 'Cancelled' && !job.verified_cancellation))
    return { reason: 'Verify the SAP cancellation before posting.', path: null };
  if (!permitted) return { reason: 'Posting permission is required for this receipt.', path: null };
  return { reason: '', path: `${kind === 'GRN' ? '/grn/new' : '/ses/new'}?gate=${encodeURIComponent(gateId)}` };
}