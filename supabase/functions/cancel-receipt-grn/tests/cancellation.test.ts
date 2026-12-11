// Every network request is intercepted. These tests cannot call SAP or Cloud.
let handler: ((request: Request) => Promise<Response>) | undefined;
const serve = Deno.serve;
Object.defineProperty(Deno, 'serve', { configurable: true, value: (fn: typeof handler) => { handler = fn; } });
await import('../index.ts');
Object.defineProperty(Deno, 'serve', { configurable: true, value: serve });
const USER = '00000000-0000-4000-8000-000000000001';
const ROLE = '00000000-0000-4000-8000-000000000020';
const gateId = '2007260107';
const endpoint = "/sap/service/0001/GateHeader('{gate_id}')/postGoodsReceipt";
const documents = [{ material_doc: '5000001882', material_doc_year: '2026' }];
const posting = { gate_id: gateId, kind: 'GRN', state: 'Posted', endpoint, updated_at: '2026-12-11T09:00:00+00:00', documents, approval_round: 1 };
const settings = [
  { name: '__connection__', config: { middlewareUrl: 'https://middleware.example.test', sapHost: 'https://sap.example.test' } },
  { name: 'Cancel Mat Doc Against DMR', config: { status: 'Active', method: 'POST', endpoint: endpoint.replace('postGoodsReceipt', 'cancelGoodsReceipt') } },
  { name: 'Get Material Documents By Gate ID', config: { status: 'Active', method: 'GET', endpoint: "/sap/service/0001/Docs?$filter=GateId eq '{gate_id}'", rowsPath: 'value', baseUrl: 'https://sap.example.test' } },
];
const reply = (value: unknown, status = 200) => new Response(JSON.stringify(value), { status, headers: { 'Content-Type': 'application/json' } });
const assert = (value: unknown, message: string) => { if (!value) throw new Error(message); };
async function run(options: { action?: string; authorized?: boolean; stale?: boolean; sapStatus?: number; missing?: boolean; duplicate?: boolean; verification?: boolean } = {}) {
  const originalFetch = globalThis.fetch;
  const vars = ['SUPABASE_URL', 'SUPABASE_ANON_KEY', 'SUPABASE_SERVICE_ROLE_KEY'];
  const previous = vars.map(key => Deno.env.get(key));
  Deno.env.set(vars[0], 'https://backend.example.test'); Deno.env.set(vars[1], 'test-key'); Deno.env.set(vars[2], 'test-key');
  const calls: { path: string; method: string; body: unknown }[] = [];
  globalThis.fetch = async (input, init) => {
    const req = new Request(input, init), url = new URL(req.url);
    const body = req.method === 'POST' ? await req.clone().json() : null;
    calls.push({ path: url.pathname, method: req.method, body });
    if (url.hostname === 'backend.example.test') {
      if (url.pathname === '/auth/v1/user') return reply({ id: USER, aud: 'authenticated', role: 'authenticated' });
      if (url.pathname.endsWith('/rpc/grn_cancel_actor_allowed')) return reply(options.authorized !== false);
      if (url.pathname.endsWith('/rpc/claim_grn_cancellation')) return options.stale ? reply({ message: 'GRN or approval changed; refresh before cancellation' }, 409) : reply({ token: 'token', posting_updated_at: posting.updated_at, documents });
      if (url.pathname.endsWith('/rpc/finish_grn_cancellation')) return reply(null);
      if (url.pathname.endsWith('/rpc/confirm_grn_cancellation')) return reply({ ...posting, state: 'Cancelled' });
      if (url.pathname.endsWith('/receipt_postings')) return reply(options.missing ? { ...posting, documents: [] } : posting);
      if (url.pathname.endsWith('/receipt_grn_cancellations')) return reply(null);
      if (url.pathname.endsWith('/sap_api_configs')) return reply(options.duplicate ? [...settings, settings[1]] : settings);
    }
    if (url.hostname === 'middleware.example.test' && url.pathname === '/api/odata') {
      if (req.method === 'POST') return reply({ value: [{ MaterialDoc: '5000001883', MaterialDocYear: '2026' }] }, options.sapStatus ?? 200);
      return reply({ value: options.verification === false ? [] : [{ GateId: gateId, MaterialDoc: '5000001883', MaterialDocYear: '2026', CancelRefDoc: '5000001882', CancelRefYear: '2026' }] });
    }
    throw new Error('Unmocked request rejected');
  };
  try {
    if (!handler) throw new Error('Handler not registered');
    const response = await handler(new Request('https://function.example.test', { method: 'POST', headers: { Authorization: 'Bearer test-session', 'Content-Type': 'application/json' }, body: JSON.stringify({ action: options.action ?? 'cancel', gateId, roleId: ROLE, expectedUpdated: posting.updated_at, expectedRound: 1, documents }) }));
    return { status: response.status, data: await response.json(), calls };
  } finally {
    globalThis.fetch = originalFetch;
    vars.forEach((key, i) => { const value = previous[i]; if (value === undefined) Deno.env.delete(key); else Deno.env.set(key, value); });
  }
}
Deno.test('assigned Approver completes one cancellation and server verification', async () => {
  const result = await run(); assert(result.data.verified === true, 'Verification did not complete');
  const writes = result.calls.filter(call => call.path === '/api/odata' && call.method === 'POST');
  assert(writes.length === 1, 'Cancellation did not send exactly once'); assert(JSON.stringify(writes[0].body) === '{}', 'Cancellation body changed');
  const claim = result.calls.findIndex(call => call.path.endsWith('/claim_grn_cancellation'));
  assert(claim >= 0 && claim < result.calls.indexOf(writes[0]), 'SAP write occurred before reservation');
});
Deno.test('checking the tab is read-only', async () => { const result = await run({ action: 'check' }); assert(result.data.allowed === true, 'Access not reported'); assert(!result.calls.some(call => call.path === '/api/odata'), 'Check called SAP'); });
Deno.test('unrelated actor cannot dispatch cancellation', async () => { const result = await run({ authorized: false }); assert(result.status === 403, 'Actor not denied'); assert(!result.calls.some(call => call.path === '/api/odata'), 'Denied actor called SAP'); });
Deno.test('stale approval or posting cannot dispatch cancellation', async () => { const result = await run({ stale: true }); assert(result.status === 409, 'Stale snapshot not rejected'); assert(!result.calls.some(call => call.path === '/api/odata'), 'Stale snapshot called SAP'); });
Deno.test('missing document blocks cancellation', async () => { const result = await run({ missing: true }); assert(result.status === 409, 'Missing references accepted'); assert(!result.calls.some(call => call.path === '/api/odata'), 'Missing document called SAP'); });
Deno.test('duplicate configured action blocks cancellation', async () => { const result = await run({ duplicate: true }); assert(result.status === 409, 'Ambiguous action accepted'); assert(!result.calls.some(call => call.path === '/api/odata'), 'Ambiguous action called SAP'); });
Deno.test('uncertain response retains verification lock', async () => { const result = await run({ sapStatus: 500 }); assert(result.data.ok === false, 'Failed SAP response accepted'); const finish = result.calls.find(call => call.path.endsWith('/finish_grn_cancellation')); assert((finish?.body as Record<string, unknown>)?._rejected === false, 'Uncertain result released the reservation'); });
Deno.test('definite SAP rejection permits a new explicit confirmation', async () => { const result = await run({ sapStatus: 400 }); assert(result.data.ok === false, 'Rejection accepted'); const finish = result.calls.find(call => call.path.endsWith('/finish_grn_cancellation')); assert((finish?.body as Record<string, unknown>)?._rejected === true, 'Definite rejection held forever'); });
Deno.test('SAP success without matching reversal cannot mark Cancelled', async () => { const result = await run({ verification: false }); assert(result.data.ok === true && result.data.verified === false, 'Missing evidence marked verified'); assert(!result.calls.some(call => call.path.endsWith('/confirm_grn_cancellation')), 'Unverified transition called'); });
