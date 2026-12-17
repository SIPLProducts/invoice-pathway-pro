import type { SupabaseClient } from 'npm:@supabase/supabase-js@2';
import { verifiedGrnReversals } from './grnCancellation.ts';
import { middlewareOrigin } from './middlewareOrigin.ts';
const record = (v: unknown): Record<string, unknown> => v && typeof v === 'object' && !Array.isArray(v) ? v as Record<string, unknown> : {};
function collection(data: unknown, path: string): Record<string, unknown>[] {
  let value: unknown = data;
  for (const part of path.split('.')) value = record(value)[part];
  if (!Array.isArray(value)) throw new Error('SAP did not return the configured material-document list.');
  return value.map(record);
}

/** Server-fetched evidence only; never replay cancellation here. */
export async function verifyReceiptGrnCancellation(service: SupabaseClient, actorId: string, gateId: string, expected?: { updatedAt: string; documents: unknown }): Promise<void> {
    const { data: posting, error: postingError } = await service.from('receipt_postings').select('*').eq('gate_id', gateId).eq('kind', 'GRN').maybeSingle();
    if (postingError) throw new Error('Posting status could not be checked.');
    if (!posting || !['Posted', 'Cancelled'].includes(posting.state)) throw new Error('Only a successful GRN can be checked for cancellation.');
    if (posting.state === 'Cancelled' && posting.verified_cancellation) return;
    if (expected && (Date.parse(posting.updated_at) !== Date.parse(expected.updatedAt) || JSON.stringify(posting.documents) !== JSON.stringify(expected.documents))) throw new Error('Original GRN changed; review the cancellation outcome in SAP.');
    const { data: settings, error: settingsError } = await service.from('sap_api_configs').select('name,config').in('name', ['__connection__', 'Get Material Documents By Gate ID']);
    if (settingsError) throw new Error('SAP settings could not be loaded.');
    const connection = record(settings?.find(s => s.name === '__connection__')?.config);
    const api = record(settings?.find(s => s.name === 'Get Material Documents By Gate ID')?.config);
    if (api.status !== 'Active' || api.method !== 'GET') throw new Error('Activate Get Material Documents By Gate ID in SAP API Settings.');
    const middleware = record(api.middleware);
    const base = middlewareOrigin(String(connection.middlewareUrl || middleware.url || ''), Deno.env.get('DMR_MIDDLEWARE_ALLOWED_ORIGINS') ?? '', Deno.env.get('DMR_MIDDLEWARE_INTERNAL_URL') ?? '');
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
      const resolved: URL = new URL(next, new URL(path, sapBase));
      if (resolved.origin !== sapBase.origin || !resolved.pathname.startsWith(servicePath) || resolved.username || resolved.password) throw new Error('SAP pagination left the configured service.');
      path = resolved.pathname + resolved.search;
    }
    const reversals = verifiedGrnReversals(gateId, collection({ value: posting.documents }, 'value'), rows);
    const result = await service.rpc('confirm_grn_cancellation', { _actor: actorId, _gate: gateId, _expected_updated: posting.updated_at, _reversals: reversals });
    if (result.error) throw new Error(result.error.message);

}
