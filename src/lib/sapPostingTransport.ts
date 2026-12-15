import { dmrPlantCommand } from './dmrPlantCommands';
import { getSapApis, type SapApi } from './sapApisStore';
import { fillSapPath, getSapTargetHeaders, parseEndpoint } from './sapTarget';
import { resolveProxyUrl, resolveProxySecret } from '@/hooks/useSapProxy';
import { ensureSapConnectionLoaded } from './sapConnection';
import { logTag } from './sapCallLog';
import { grnResultDocuments, sapResponseText, sapResponseDetails } from './grnPostResult';
import { postingCommand, postingKind, postingReferences, postingPreflight, sapDefinitelyRejected, SAP_REJECTED_NOTE, type Posting } from './receiptPosting';
import { readSapConfigured } from './sapConfiguredRead';
import { findGrnGate, grnGateReadPath } from './grnGateData';
import { grnPostingDateIssue } from './grnRequest';
import { notifyReceiptUpdate } from './receiptUpdates';
import { buildSchemaFromApi } from './sapApiSchemas';

export interface GrnPostResult { ok: boolean; data?: Record<string, unknown>; documents?: Record<string, unknown>[]; error?: string; prepared?: boolean; bookkeepingWarning?: string; httpStatus?: number; responseText?: string; rejected?: boolean; receiptSource?: { dmr: Record<string, unknown>; childKey?: string } }
const message = (e: unknown) => (e as { message?: string })?.message ?? String(e);

/** Existing generic OData transport: unchanged path, headers, body and middleware auth. */
async function send(api: SapApi, gateId: string, body: Record<string, unknown>): Promise<GrnPostResult> {
  const headers: Record<string, string> = {
    'Content-Type': 'application/json', Accept: 'application/json', 'ngrok-skip-browser-warning': 'true',
    ...getSapTargetHeaders(api), 'x-sap-path': fillSapPath(api.endpoint, { gate_id: gateId }), ...logTag(api.name, 'write'),
  };
  const secret = resolveProxySecret(api);
  if (secret) headers['x-proxy-secret'] = secret;
  try {
    const res = await fetch(`${resolveProxyUrl(api)}/api/odata`, { method: 'POST', headers, body: JSON.stringify(body), credentials: 'omit' });
    const text = await res.text();
    let data: unknown = null;
    try { data = text ? JSON.parse(text) : null; } catch { /* retain non-JSON error behavior */ }
    const response = { httpStatus: res.status, responseText: sapResponseText(data ?? text) };
    if (!res.ok) {
      const e = (data as { error?: { message?: string; details?: { message?: string }[] } } | null)?.error;
      return { ok: false, error: e?.details?.[0]?.message || e?.message || `SAP returned ${res.status}`, rejected: sapDefinitelyRejected(res.status, data), ...response };
    }
    const documents = grnResultDocuments(data);
    return { ok: true, data: documents[0] ?? {}, documents, ...response };
  } catch (e) { return { ok: false, error: message(e) }; }
}
export async function prepareSapPosting(api: SapApi, gateId: string, body: Record<string, unknown>): Promise<Posting> {
  const kind = postingKind(api);
  if (!kind) throw new Error('Select a configured GRN or SES posting action');
  const dateIssue = kind === 'GRN' ? grnPostingDateIssue(api, body) : null;
  if (dateIssue) throw new Error(dateIssue);
  const choices = await dmrPlantCommand({ action: 'postingPlant', gateId, kind });
  if (!choices.manual_enabled) throw new Error('Automatic posting only: submit this receipt for approval.');
  return postingCommand(gateId, kind, 'prepare', { api, body, automatic: false });
}
export async function executeSapPosting(api: SapApi | null | undefined, gateId: string, body: Record<string, unknown>, prepared?: Posting, automatic = false): Promise<GrnPostResult> {
  if (!api) return { ok: false, error: 'Posting API is not configured in SAP API Settings.' };
  try {
    await ensureSapConnectionLoaded();
    if (!resolveProxyUrl(api)) return { ok: false, error: 'Middleware URL not set in SAP API Settings.' };
    const kind = postingKind(api);
    // Existing cancellation remains on its original transport, not a posting command.
    if (!kind) return send(api, gateId, body);
    const dateIssue = kind === 'GRN' ? grnPostingDateIssue(api, body) : null;
    if (dateIssue) return { ok: false, error: dateIssue };
    const job = prepared ?? await prepareSapPosting(api, gateId, body);
    if (!automatic && job.mode !== 'Manual') return { ok: false, error: 'Posting route changed. Prepare this request again before manual posting.' };
    if (automatic && job.mode !== 'Automatic') return { ok: false, error: 'Prepare an Automatic request after final approval before posting.' };
    const service = parseEndpoint(api.endpoint)?.servicePath;
    const reader = getSapApis().find(a => a.status === 'Active' && a.method === 'GET' && /get[ _-]?dmr[ _-]?list/i.test(a.name) && parseEndpoint(a.endpoint)?.servicePath === service);
    if (!reader || !service) return { ok: false, error: 'Configure an active DMR list read on the posting service to verify duplicate status.' };
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 30000);
    const childKey = reader.childKey || buildSchemaFromApi(reader).childKey;
    let row: Record<string, unknown> | undefined;
    try { row = findGrnGate(await readSapConfigured(reader, grnGateReadPath(reader, childKey), controller.signal), gateId, reader.rowKey || 'gate_id'); }
    finally { clearTimeout(timer); }
    if (!row) return { ok: false, error: 'Receipt not found in the configured SAP read; no posting sent.' };
    const blocked = postingPreflight(kind, row, body);
    if (blocked) return { ok: false, error: blocked };
    const freshDateIssue = kind === 'GRN' ? grnPostingDateIssue(api, body, row) : null;
    if (freshDateIssue) return { ok: false, error: freshDateIssue };
    const claimed = await postingCommand(gateId, kind, 'claim', { api, body, automatic });
    if (!claimed.claim_token) return { ok: false, error: 'No posting reservation returned; no SAP request sent.' };
    const result = await send(api, gateId, body);
    // Reuse the verified pre-write DMR; this local print source never enters the SAP payload.
    if (result.ok && kind === 'GRN') result.receiptSource = { dmr: row, childKey };
    const references = result.ok ? postingReferences(result.documents ?? []) : [];
    const failureDetails = sapResponseDetails(result).map(detail => `${detail.label}: ${detail.value}`).join('\n');
    let rejected = false;
    if (!result.ok && result.rejected) {
      // SAP refused the request, so nothing was created: keep the receipt postable. An older database falls back to the lock below.
      try { await postingCommand(gateId, kind, 'fail', { token: claimed.claim_token, note: `${SAP_REJECTED_NOTE}\n${failureDetails}`.slice(0, 2000) }); rejected = true; }
      catch { /* fall back to the unconfirmed lock */ }
    }
    result.rejected = rejected;
    if (!rejected) try {
      const failureNote = `SAP outcome requires verification; automatic retry blocked.\n${failureDetails}`.slice(0, 2000);
      await postingCommand(gateId, kind, 'finish', { token: claimed.claim_token, documents: references, note: result.ok ? (references.length ? '' : 'SAP response contained no document reference; verify in SAP.') : failureNote });
    } catch {
      result.bookkeepingWarning = 'SAP outcome could not be recorded. Another attempt is blocked; review posting status.';
    }
    notifyReceiptUpdate();
    if (!result.ok) result.error = `${result.error ?? 'Posting failed'}\n${rejected ? 'SAP rejected the request, so nothing was posted. Correct the cause and post again.' : 'Verify the outcome in SAP before retrying; duplicate protection is active.'}`;
    return result;
  } catch (e) { return { ok: false, error: message(e) }; }
}