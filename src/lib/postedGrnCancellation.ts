import type { SapApi } from './sapApisStore';
import type { Posting } from './receiptPosting';
import { parseEndpoint } from './sapTarget';
import type { GrnPostResult } from './sapPostingTransport';

export function canCancelPostedGrn(job: Pick<Posting, 'kind' | 'state'>, canWrite: boolean) {
  return canWrite && job.kind === 'GRN' && job.state === 'Posted';
}

export function postedGrnCancelApi(apis: SapApi[], endpoint: string): SapApi {
  const service = parseEndpoint(endpoint)?.servicePath;
  const matches = service ? apis.filter(api => api.status === 'Active' && api.method === 'POST' && /cancelgoodsreceipt/i.test(api.endpoint) && parseEndpoint(api.endpoint)?.servicePath === service && api.endpoint.includes('{gate_id}')) : [];
  if (matches.length !== 1) throw new Error('Configure exactly one active Cancel Mat Doc Against DMR action on this GRN service in SAP API Settings. No cancellation was sent.');
  return matches[0];
}

/** Hold a local cancellation attempt until SAP evidence clears it; never auto-retry a write. */
const attempts = new Map<string, 'busy' | 'verification-required'>();
export function cancellationAttemptKey(job: Pick<Posting, 'gate_id' | 'documents'>) {
  return JSON.stringify([job.gate_id, job.documents]);
}
export function cancellationNeedsVerification(key: string) { return attempts.get(key) === 'verification-required'; }
export function clearCancellationAttempt(key: string) { attempts.delete(key); }
export async function dispatchGrnCancellation(key: string, send: () => Promise<GrnPostResult>): Promise<GrnPostResult> {
  if (attempts.has(key)) throw new Error('Check SAP cancellation before another cancellation attempt. No additional SAP write was sent.');
  attempts.set(key, 'busy');
  try {
    const result = await send();
    const definiteRejection = !result.ok && result.httpStatus != null && result.httpStatus >= 400 && result.httpStatus < 500 && result.httpStatus !== 408;
    if (definiteRejection) attempts.delete(key);
    else attempts.set(key, 'verification-required');
    return result;
  } catch (error) { attempts.set(key, 'verification-required'); throw error; }
}