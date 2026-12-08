import { corsHeaders } from 'npm:@supabase/supabase-js@2/cors';
import { createClient } from 'npm:@supabase/supabase-js@2';
import { z } from 'npm:zod@3.25.76';
import { verifiedGrnReversals } from '../_shared/grnCancellation.ts';

const input = z.object({ gateId: z.string().regex(/^[A-Za-z0-9_-]{1,64}$/) }).strict();
const json = (data: unknown, status = 200) => new Response(JSON.stringify(data), { status, headers: { ...corsHeaders, 'Content-Type': 'application/json' } });
const record = (v: unknown): Record<string, unknown> => v && typeof v === 'object' && !Array.isArray(v) ? v as Record<string, unknown> : {};
function collection(data: unknown, path: string): Record<string, unknown>[] {
  let value: unknown = data;
  for (const part of path.split('.')) value = record(value)[part];
  if (!Array.isArray(value)) throw new Error('SAP did not return the configured material-document list.');
  return value.map(record);
}
Deno.serve(async req => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders });
  if (req.method !== 'POST') return json({ error: 'POST required' }, 405);
  try {
    const url = Deno.env.get('SUPABASE_URL');
    const key = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
    const anon = Deno.env.get('SUPABASE_ANON_KEY');
    if (!url || !key || !anon) throw new Error('Server configuration unavailable.');
    const caller = createClient(url, anon, { global: { headers: { Authorization: req.headers.get('Authorization') ?? '' } }, auth: { persistSession: false } });
    const { data: auth, error: authError } = await caller.auth.getUser();
    if (authError || !auth.user) return json({ error: 'Sign in to verify GRN cancellation.' }, 401);
    const parsed = input.safeParse(await req.json());
    if (!parsed.success) return json({ error: 'Select a valid DMR number.' }, 400);
    const gateId = parsed.data.gateId;
    const service = createClient(url, key, { auth: { persistSession: false } });
    const { data: profile } = await service.from('profiles').select('status,deleted_at').eq('id', auth.user.id).maybeSingle();
    const permissions = await Promise.all(['grn', 'dmr'].map(screen => service.rpc('has_permission', { _user_id: auth.user.id, _screen_key: screen, _action: screen === 'grn' ? 'create' : 'edit' })));
    if (profile?.status !== 'active' || profile.deleted_at || !permissions.some(p => !p.error && p.data === true)) return json({ error: 'Cancellation recovery permission required.' }, 403);
    const { data: approval, error: approvalError } = await service.from('receipt_approvals').select('plant_id').eq('gate_id', gateId).maybeSingle();
    if (approvalError) throw new Error('Approval status could not be checked.');
    if (approval) {
      const [master, membership, plant] = await Promise.all([service.rpc('is_master_admin', { _user_id: auth.user.id }), service.from('user_plants').select('id').eq('user_id', auth.user.id).eq('plant_id', approval.plant_id), service.from('plants').select('status,deleted_at').eq('id', approval.plant_id).maybeSingle()]);
      if (master.error || membership.error || plant.error || plant.data?.status !== 'active' || plant.data.deleted_at || !(master.data === true || membership.data?.length)) return json({ error: 'Active plant assignment required.' }, 403);
    }
    const { data: posting, error: postingError } = await service.from('receipt_postings').select('*').eq('gate_id', gateId).eq('kind', 'GRN').maybeSingle();
    if (postingError) throw new Error('Posting status could not be checked.');
    if (!posting || !['Posted', 'Cancelled'].includes(posting.state)) return json({ error: 'Only a successful GRN can be checked for cancellation.' }, 409);
    if (posting.state === 'Cancelled') return json({ verified: true });
    const { data: settings, error: settingsError } = await service.from('sap_api_configs').select('name,config').in('name', ['__connection__', 'Get Material Documents By Gate ID']);
    if (settingsError) throw new Error('SAP settings could not be loaded.');
    const connection = record(settings?.find(s => s.name === '__connection__')?.config);
    const api = record(settings?.find(s => s.name === 'Get Material Documents By Gate ID')?.config);
    if (api.status !== 'Active' || api.method !== 'GET') throw new Error('Activate Get Material Documents By Gate ID in SAP API Settings.');
    const middleware = record(api.middleware);
    const base = String(connection.middlewareUrl || middleware.url || '').trim().replace(/\/+$/, '').replace(/\/api$/, '');
    if (!base.startsWith('https://')) throw new Error('Cancellation verification requires a configured public HTTPS middleware URL. Relative same-origin URLs cannot be reached by the verification server.');
    const proxy = new URL(base);
    if (proxy.protocol !== 'https:' || proxy.username || proxy.password || /^(localhost|127\.|10\.|192\.168\.|169\.254\.|\[)/i.test(proxy.hostname)) throw new Error('Cancellation verification requires a configured public HTTPS middleware URL.');
    const sapBase = new URL(String(api.baseUrl || connection.sapHost || ''));
    if (sapBase.protocol !== 'https:' || sapBase.username || sapBase.password) throw new Error('Configure a valid HTTPS SAP read origin.');
    const raw = String(api.endpoint || '');
    if (!raw.startsWith('/sap/') || raw.includes('..') || !raw.includes('{gate_id}')) throw new Error('Configure a Gate-filtered material-document endpoint.');
    let path: string | null = raw.replace(/\{gate_id\}/g, encodeURIComponent(gateId)).replace(/ /g, '%20');
    if (/\{[^}]+\}/.test(path)) throw new Error('Unsupported SAP endpoint placeholder.');
    const initial = new URL(path, sapBase);
    const servicePath = initial.pathname.slice(0, initial.pathname.lastIndexOf('/') + 1);
    const rows: Record<string, unknown>[] = [];
    const visited = new Set<string>();
    const signal = AbortSignal.timeout(30000);
    while (path) {
      if (visited.has(path) || visited.size >= 1000) throw new Error('SAP pagination is repeated or incomplete.');
      visited.add(path);
      const headers: Record<string, string> = { Accept: 'application/json', 'ngrok-skip-browser-warning': 'true', 'x-sap-path': path, 'x-sap-service-path': servicePath.replace(/\/$/, ''), 'x-sap-read-origin': sapBase.origin };
      const secret = String(connection.proxySecret || middleware.secret || '');
      if (secret) headers['x-proxy-secret'] = secret;
      const scripts = record(api.scripts);
      if (typeof scripts.csrfFetch === 'boolean') headers['x-sap-csrf'] = scripts.csrfFetch ? 'on' : 'off';
      if (typeof scripts.authUser === 'string' && /^[A-Za-z0-9_.@-]{1,64}$/.test(scripts.authUser)) headers['x-sap-user'] = scripts.authUser;
      const response = await fetch(`${base}/api/odata`, { method: 'GET', headers, signal, credentials: 'omit', redirect: 'error' });
      if (!response.ok) throw new Error(`SAP cancellation verification failed (HTTP ${response.status}); posting remains blocked.`);
      const data = await response.json();
      rows.push(...collection(data, String(api.rowsPath || 'value')));
      const next = record(data)['@odata.nextLink'];
      if (typeof next !== 'string') { path = null; continue; }
      const resolved = new URL(next, new URL(path, sapBase));
      if (resolved.origin !== sapBase.origin || !resolved.pathname.startsWith(servicePath) || resolved.username || resolved.password) throw new Error('SAP pagination left the configured service.');
      path = resolved.pathname + resolved.search;
    }
    const reversals = verifiedGrnReversals(gateId, collection({ value: posting.documents }, 'value'), rows);
    const result = await service.rpc('confirm_grn_cancellation', { _actor: auth.user.id, _gate: gateId, _expected_updated: posting.updated_at, _reversals: reversals });
    if (result.error) throw new Error(result.error.message);
    return json({ verified: true });
  } catch (error) {
    return json({ error: error instanceof Error ? error.message : 'SAP cancellation could not be verified; posting remains blocked.' }, 400);
  }
});