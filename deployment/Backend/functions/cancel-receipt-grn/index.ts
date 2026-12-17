import { corsHeaders } from 'npm:@supabase/supabase-js@2/cors';
import { createClient } from 'npm:@supabase/supabase-js@2';
import { z } from 'npm:zod@3.25.76';
import { cancellationHeaders, cancellationRecord, cancellationTarget } from '../_shared/grnCancellationTarget.ts';
import { middlewareOrigin } from '../_shared/middlewareOrigin.ts';
import { verifyReceiptGrnCancellation } from '../_shared/verifyGrnCancellation.ts';
const input = z.object({ action: z.enum(['check','cancel']), gateId: z.string().regex(/^[A-Za-z0-9_-]{1,64}$/), roleId: z.string().uuid(), expectedUpdated: z.string().datetime({ offset: true }).optional(), expectedRound: z.number().int().positive().nullable().optional(), documents: z.array(z.record(z.unknown())).max(1000).optional() }).strict();
const json = (data: unknown, status = 200) => new Response(JSON.stringify(data), { status, headers: { ...corsHeaders, 'Content-Type': 'application/json' } });
Deno.serve(async req => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders });
  if (req.method !== 'POST') return json({ error: 'POST required' }, 405);
  try {
    const url = Deno.env.get('SUPABASE_URL'), anon = Deno.env.get('SUPABASE_ANON_KEY'), key = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
    if (!url || !anon || !key) throw new Error('Server configuration unavailable.');
    const caller = createClient(url, anon, { global: { headers: { Authorization: req.headers.get('Authorization') ?? '' } }, auth: { persistSession: false } });
    const { data: auth, error: authError } = await caller.auth.getUser();
    if (authError || !auth.user) return json({ error: 'Sign in to cancel GRN.' }, 401);
    const parsed = input.safeParse(await req.json().catch(() => null));
    if (!parsed.success) return json({ error: 'Select a valid DMR, role and original GRN snapshot.' }, 400);
    const { action, gateId, roleId } = parsed.data;
    const service = createClient(url, key, { auth: { persistSession: false } });
    const access = await service.rpc('grn_cancel_actor_allowed', { _actor: auth.user.id, _gate: gateId, _role: roleId, _recovery: false });
    if (access.error) throw new Error('Cancellation access could not be checked.');
    if (access.data !== true) return action === 'check' ? json({ allowed: false, reason: 'Assigned Approver or Create GRN access for this plant is required.' }) : json({ error: 'Assigned Approver or GRN cancellation access and active plant assignment required.' }, 403);
    const { data: posting, error: postingError } = await service.from('receipt_postings').select('*').eq('gate_id', gateId).eq('kind','GRN').maybeSingle();
    if (postingError) throw new Error('GRN status could not be checked.');
    let reason = !posting || posting.state !== 'Posted' ? 'Cancellation requires a confirmed posted GRN.' : '';
    const reservation = await service.from('receipt_grn_cancellations').select('state').eq('gate_id', gateId).maybeSingle();
    if (reservation.error) throw new Error('Cancellation reservation could not be checked.');
    if (['Reserved','Uncertain'].includes(reservation.data?.state ?? '')) reason = 'Check cancellation in SAP before another attempt.';
    const { data: settings, error: settingsError } = await service.from('sap_api_configs').select('name,config');
    if (settingsError) throw new Error('SAP settings could not be loaded.');
    let api: Record<string, unknown> | null = null;
    try { api = cancellationTarget(settings ?? [], posting?.endpoint ?? ''); } catch (error) { reason ||= error instanceof Error ? error.message : 'Review cancellation settings.'; }
    const connection = cancellationRecord(settings?.find(row => row.name === '__connection__')?.config);
    const middleware = cancellationRecord(api?.middleware);
    let base = '', headers: Record<string,string> = {};
    try {
      base = middlewareOrigin(String(connection.middlewareUrl || middleware.url || ''), Deno.env.get('DMR_MIDDLEWARE_ALLOWED_ORIGINS') ?? '', Deno.env.get('DMR_MIDDLEWARE_INTERNAL_URL') ?? '');
      if (api) headers = cancellationHeaders(api, gateId, String(connection.proxySecret || middleware.secret || ''));
    } catch (error) { reason ||= error instanceof Error ? error.message : 'Review middleware connection.'; }
    const documents = posting?.documents;
    if (!Array.isArray(documents) || !documents.length || documents.some(value => { const row = cancellationRecord(value); return !/[1-9A-Za-z]/.test(String(row.material_doc ?? '')) || !/[1-9]/.test(String(row.material_doc_year ?? '')); })) reason ||= 'Original SAP Material Document and year are missing.';
    if (action === 'check') return json({ allowed: !reason, reason });
    if (reason || !api || !posting) return json({ error: reason || 'Cancellation action unavailable.' }, 409);
    if (!parsed.data.expectedUpdated || parsed.data.expectedRound === undefined || !parsed.data.documents) return json({ error: 'Refresh and confirm the original GRN before cancellation.' }, 400);
    const claim = await service.rpc('claim_grn_cancellation', { _actor: auth.user.id, _gate: gateId, _role: roleId, _updated: parsed.data.expectedUpdated, _round: parsed.data.expectedRound, _documents: parsed.data.documents });
    if (claim.error || !claim.data?.token) return json({ error: claim.error?.message || 'Cancellation reservation unavailable; no SAP request sent.' }, 409);
    // Once reserved, all failures are held unless SAP definitely rejected the request.
    let response: Response;
    try { response = await fetch(`${base}/api/odata`, { method: 'POST', headers, body: '{}', credentials: 'omit', redirect: 'error', signal: AbortSignal.timeout(30000) }); }
    catch { await service.rpc('finish_grn_cancellation', { _gate: gateId, _token: claim.data.token, _rejected: false }); return json({ ok: false, error: 'Cancellation outcome is unconfirmed. Check cancellation in SAP before retrying.' }); }
    const text = await response.text().catch(() => '');
    const rejected = !response.ok && response.status >= 400 && response.status < 500 && response.status !== 408;
    const finished = await service.rpc('finish_grn_cancellation', { _gate: gateId, _token: claim.data.token, _rejected: rejected });
    if (finished.error) return json({ ok: false, error: 'Cancellation outcome could not be recorded. Check cancellation in SAP before retrying.' });
    if (!response.ok) return json({ ok: false, httpStatus: response.status, error: rejected ? `SAP rejected GRN cancellation (${response.status}).` : 'Cancellation outcome is unconfirmed. Check cancellation in SAP before retrying.' });
    let data: unknown = null; try { data = text ? JSON.parse(text) : null; } catch { /* verification remains authoritative */ }
    try { await verifyReceiptGrnCancellation(service, auth.user.id, gateId, { updatedAt: claim.data.posting_updated_at, documents: claim.data.documents }); return json({ ok: true, verified: true, data }); }
    catch (error) { return json({ ok: true, verified: false, data, warning: `SAP cancellation succeeded; verification required. ${error instanceof Error ? error.message : 'Check cancellation in SAP.'}` }); }
  } catch (error) { return json({ error: error instanceof Error ? error.message : 'GRN cancellation could not proceed.' }, 400); }
});
