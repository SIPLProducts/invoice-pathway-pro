import { actor, plant, state } from './mock-client.ts';
const originalEnv = Deno.env.get;
const originalServe = Deno.serve;
const originalFetch = globalThis.fetch;
let handler: ((request: Request) => Promise<Response>) | undefined;
let allowlist = '';
let internalUrl = '';
let reads = 0;
let reversalPresent = true;
let gateStatus = 'Open';
Deno.env.get = (key: string) => key === 'DMR_MIDDLEWARE_INTERNAL_URL' ? internalUrl : key === 'DMR_MIDDLEWARE_ALLOWED_ORIGINS' ? allowlist : ({ SUPABASE_URL: 'https://backend.example.test', SUPABASE_ANON_KEY: 'test-only-public', SUPABASE_SERVICE_ROLE_KEY: 'test-only-private' }[key]);
Deno.serve = ((callback: typeof handler) => { handler = callback; return {} as Deno.HttpServer; }) as typeof Deno.serve;
globalThis.fetch = async (url, init) => {
  if (url !== 'https://192.168.1.40:9000/api/odata' || init?.method !== 'GET' || init.credentials !== 'omit' || init.redirect !== 'error') throw new Error('Unexpected transport or SAP write');
  reads++;
  const path = (init.headers as Record<string, string>)['x-sap-path'];
  return new Response(JSON.stringify({ value: path.includes('Documents')
    ? (reversalPresent ? [{ GateId: '2007260101', MaterialDoc: '5000002002', MaterialDocYear: '2026', CancelRefDoc: '5000002001', CancelRefYear: '2026' }] : [])
    : [{ GateId: '2007260101', Plant: '2007', GateStatus: gateStatus }] }));
};
function assert(value: boolean, message: string) { if (!value) throw new Error(message); }
async function request(body: unknown) {
  if (!handler) throw new Error('Handler not loaded');
  return handler(new Request('https://backend.example.test/functions/v1/test', { method: 'POST', headers: { Authorization: 'Bearer test-session' }, body: JSON.stringify(body) }));
}
Deno.test('authenticated LAN submission and cancellation verification use server allowlist and preserve guards', async () => {
  try {
    await import('../index.ts');
    state.authenticated = false;
    assert((await request({ action: 'submit', gateId: '2007260101', plantId: plant })).status === 401 && reads === 0, 'signed-out must not read SAP');
    state.authenticated = true; state.permission = false;
    assert((await request({ action: 'submit', gateId: '2007260101', plantId: plant })).status === 403 && reads === 0, 'no permission must not read SAP');
    state.permission = true;
    const blocked = await request({ action: 'submit', gateId: '2007260101', plantId: plant });
    assert(blocked.status === 400 && reads === 0 && (await blocked.json()).error.includes('LAN middleware is not enabled'), 'LAN must be opt-in before SAP or approval writes');
    allowlist = 'https://192.168.1.40:9000'; state.calls = [];
    let response = await request({ action: 'submit', gateId: '2007260101', plantId: plant, comment: 'test submission' });
    assert(response.status === 200 && (await response.json()).approvalId === 'test-approval-id', 'allowed signed-in submission must complete');
    const bind = state.calls.find(call => call.name === 'bind_dmr_approval_plant');
    const submit = state.calls.find(call => call.name === 'receipt_approval_action');
    assert(bind?.args._actor === actor && bind?.args._code === '2007' && submit?.args._plant === plant && submit?.args._action === 'submit', 'route only verified SAP plant for authenticated actor');
    state.middlewareUrl = '/api'; state.calls = []; reads = 0;
    response = await request({ action: 'submit', gateId: '2007260101', plantId: plant });
    assert(response.status === 400 && (await response.json()).error.includes('DMR_MIDDLEWARE_INTERNAL_URL') && reads === 0 && !state.calls.some(call => call.name === 'receipt_approval_action'), 'missing internal configuration blocks before SAP and submission');
    internalUrl = 'https://192.168.1.40:9000'; state.calls = [];
    response = await request({ action: 'submit', gateId: '2007260101', plantId: plant, comment: 'same-origin submission' });
    assert(response.status === 200 && (await response.json()).approvalId === 'test-approval-id' && reads === 1, 'signed-in /api submission verifies SAP once and returns confirmed approval');
    const relativeSubmit = state.calls.filter(call => call.name === 'receipt_approval_action');
    assert(relativeSubmit.length === 1 && relativeSubmit[0].args._plant === plant && relativeSubmit[0].args._comment === 'same-origin submission', 'relative route preserves actual plant and comment without duplicate submission');
    state.calls = []; reads = 0; allowlist = '';
    response = await request({ action: 'submit', gateId: '2007260101', plantId: plant });
    assert(response.status === 400 && reads === 0 && !state.calls.some(call => call.name === 'receipt_approval_action'), 'internal fallback never bypasses exact LAN permission');
    allowlist = internalUrl;
    state.calls = [];
    assert((await request({ action: 'submit', gateId: '2007260101', plantId: '10000000-0000-4000-8000-000000000003' })).status === 409 && !state.calls.some(call => call.name === 'receipt_approval_action'), 'plant mismatch must block submission');
    state.calls = [];
    response = await request({ action: 'correctType', gateId: '2007260101', expectedType: 'DMR', receiptType: 'DSR' });
    assert(response.status === 200 && (await response.json()).receiptType === 'DSR', 'DMR to DSR correction must read back DSR');
    const correction = state.calls.find(call => call.name === 'correct_receipt_type');
    assert(correction?.args._actor === actor && correction.args._code === '2007' && correction.args._expected === 'DMR' && correction.args._type === 'DSR', 'correction uses actual actor, verified SAP plant and expected type');
    assert(!state.calls.some(call => call.name === 'bind_dmr_approval_plant' || call.name === 'receipt_approval_action'), 'type correction must not create approval or plant binding');
    gateStatus = 'GR Posted'; state.calls = [];
    assert((await request({ action: 'correctType', gateId: '2007260101', expectedType: 'DMR', receiptType: 'DSR' })).status === 400 && !state.calls.some(call => call.name === 'correct_receipt_type'), 'posted SAP receipt blocks correction even without app posting history');
    gateStatus = 'Open'; state.calls = []; state.permission = false;
    assert((await request({ action: 'correctType', gateId: '2007260101', expectedType: 'DMR', receiptType: 'DER' })).status === 403 && !state.calls.some(call => call.name === 'correct_receipt_type'), 'Change DMR access required');
    state.permission = true;
    await import('../../verify-grn-cancellation/index.ts');
    state.calls = []; reversalPresent = false;
    assert((await request({ gateId: '2007260101' })).status === 400 && !state.calls.some(call => call.name === 'confirm_grn_cancellation'), 'absent SAP reversal must not unlock repost');
    state.calls = []; reversalPresent = true;
    response = await request({ gateId: '2007260101' });
    assert(response.status === 200 && (await response.json()).verified === true, 'allowed LAN reversal check must complete');
    const confirm = state.calls.find(call => call.name === 'confirm_grn_cancellation');
    assert(confirm?.args._actor === actor && JSON.stringify(confirm?.args._reversals).includes('5000002002'), 'use actual fetched reversal and current actor');
    allowlist = ''; reads = 0; state.calls = [];
    assert((await request({ gateId: '2007260101' })).status === 400 && reads === 0 && !state.calls.some(call => call.name === 'confirm_grn_cancellation'), 'cancellation must share default LAN restriction');
  } finally { Deno.env.get = originalEnv; Deno.serve = originalServe; globalThis.fetch = originalFetch; }
});