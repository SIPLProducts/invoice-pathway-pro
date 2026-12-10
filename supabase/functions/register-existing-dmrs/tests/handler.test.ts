import { state } from './mock-client.ts';
const originalEnv = Deno.env.get;
const originalServe = Deno.serve;
const originalFetch = globalThis.fetch;
let handler: ((request: Request) => Promise<Response>) | undefined;
let reads = 0;
let failedRead = false;
let incomplete = false;
Deno.env.get = (key: string) => ({ SUPABASE_URL: 'https://cloud.example.test', SUPABASE_ANON_KEY: 'test-only-public', SUPABASE_SERVICE_ROLE_KEY: 'test-only-private' }[key]);
Deno.serve = ((callback: typeof handler) => { handler = callback; return {} as Deno.HttpServer; }) as typeof Deno.serve;
globalThis.fetch = async (_url, init) => {
  if (init?.method !== 'GET' || init.credentials !== 'omit' || init.redirect !== 'error') throw new Error('Unexpected SAP write, cookie, or redirect');
  reads++;
  if (failedRead) return new Response('{}', { status: 503 });
  if (incomplete) return new Response(JSON.stringify({ value: [{ Plant: '2007' }] }));
  const path = (init.headers as Record<string, string>)['x-sap-path'];
  return new Response(JSON.stringify(path.includes('skiptoken') ? { value: [{ GateId: '000001' }] } : { value: [{ GateId: '2007260081' }], '@odata.nextLink': 'Headers?$skiptoken=next' }));
};
await import('../index.ts');
async function request(body: unknown, method = 'POST') {
  if (!handler) throw new Error('Handler not loaded');
  return handler(new Request('https://cloud.example.test/functions/v1/register-existing-dmrs', { method, body: method === 'POST' ? JSON.stringify(body) : undefined }));
}
function assert(value: boolean, message: string) { if (!value) throw new Error(message); }
Deno.test('registration handler verifies identity, permissions, complete SAP pages and trusted confirmation', async () => {
  try {
    state.authenticated = false;
    assert((await request({ action: 'preview' })).status === 401 && reads === 0, 'signed-out preview must not read SAP');
    state.authenticated = true; state.admin = false;
    assert((await request({ action: 'preview' })).status === 403 && reads === 0, 'non-admin must not read SAP');
    state.admin = true; state.active = false;
    assert((await request({ action: 'preview' })).status === 403 && reads === 0, 'inactive account must not read SAP');
    state.active = true;
    assert((await request({ action: 'register', previewId: 'invalid' })).status === 400 && reads === 0, 'invalid token must not read SAP');
    assert((await request({ action: 'preview', gateIds: ['INVENTED'] })).status === 400, 'browser must not supply trusted Gate list');
    let response = await request({ action: 'preview' });
    assert(response.status === 200 && reads === 2, 'preview must follow both SAP pages');
    assert(state.calls.some(call => call.name === 'has_permission' && call.args._screen_key === 'dmr_all'), 'registration requires All DMR access, not a shared module grant');
    let call = state.calls.find(call => call.name === 'preview_existing_dmrs');
    assert(JSON.stringify(call?.args._gates) === JSON.stringify(['000001', '2007260081']), 'verified exact IDs must be passed to preview');
    state.calls = []; failedRead = true;
    response = await request({ action: 'register', previewId: '10000000-0000-4000-8000-000000000003' });
    assert(response.status === 400 && !state.calls.some(call => call.name === 'register_existing_dmrs'), 'failed SAP read must block registration');
    failedRead = false; incomplete = true; state.calls = [];
    assert((await request({ action: 'preview' })).status === 400 && !state.calls.some(call => call.name === 'preview_existing_dmrs'), 'incomplete identifiers must not stage partial list');
    incomplete = false; state.calls = [];
    response = await request({ action: 'register', previewId: '10000000-0000-4000-8000-000000000003' });
    call = state.calls.find(call => call.name === 'register_existing_dmrs');
    assert(response.status === 200 && JSON.stringify(call?.args._verified_gates) === JSON.stringify(['000001', '2007260081']), 'confirmation must independently verify SAP IDs');
    assert((await request({}, 'OPTIONS')).headers.has('Access-Control-Allow-Origin'), 'CORS preflight required');
  } finally { Deno.env.get = originalEnv; Deno.serve = originalServe; globalThis.fetch = originalFetch; }
});