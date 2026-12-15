import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
const mocks = vi.hoisted(() => ({ rpc: vi.fn(), fetch: vi.fn(), read: vi.fn(), plant: vi.fn() }));
vi.mock('@/integrations/supabase/client', () => ({ supabase: { rpc: mocks.rpc } }));
vi.mock('@/lib/dmrPlantCommands', () => ({ dmrPlantCommand: mocks.plant }));
vi.mock('@/lib/sapConnection', () => ({ ensureSapConnectionLoaded: vi.fn().mockResolvedValue(true) }));
vi.mock('@/hooks/useSapProxy', () => ({ resolveProxyUrl: () => '/test-proxy', resolveProxySecret: () => '' }));
vi.mock('@/lib/sapCallLog', () => ({ logTag: () => ({}) }));
vi.mock('@/lib/sapConfiguredRead', () => ({ readSapConfigured: mocks.read }));
vi.mock('@/lib/sapApiSchemas', () => ({ buildSchemaFromApi: () => ({ childKey: '_Item' }) }));
vi.mock('@/lib/sapApisStore', () => ({ getSapApis: () => [{ name: 'Get DMR List', endpoint: '/sap/service/0001/GateHeader', method: 'GET', status: 'Active' }] }));
import { executeSapPosting, prepareSapPosting } from './sapPostingTransport';
import type { SapApi } from './sapApisStore';
import type { Posting } from './receiptPosting';
const api = { name: 'Post GRN', endpoint: "/sap/service/0001/GateHeader('{gate_id}')/postGoodsReceipt", method: 'POST', status: 'Active' } as SapApi;
const body = { PostingDate: '2026-12-04', StorageLocations: '10:ST00' };
const job: Posting = { id: 'J1', gate_id: 'G1', mode: 'Manual', kind: 'GRN', request_body: body, state: 'Prepared', claim_token: 'token', api_name: api.name, endpoint: api.endpoint, approval_round: 1, claimed_by: 'U1', created_by: 'U1', created_at: '2026-12-04', updated_at: '2026-12-04', documents: [], review_note: '', verified_cancellation: null, cancelled_approval_round: null };
beforeEach(() => {
  vi.clearAllMocks(); vi.stubGlobal('fetch', mocks.fetch);
  vi.useFakeTimers({ toFake: ['Date'] }); vi.setSystemTime(new Date(2026, 11, 4, 12));
  mocks.plant.mockResolvedValue({manual_enabled:true,automatic_enabled:true});
  mocks.read.mockResolvedValue([{ gate_id: 'G1', gate_status: 'OPEN', ReceivedDate: '2026-12-04' }]);
  mocks.rpc.mockImplementation((_name, args) => Promise.resolve({ error: null, data: { ...job, state: args._action === 'claim' ? 'InFlight' : 'Prepared' } }));
  mocks.fetch.mockResolvedValue(new Response(JSON.stringify({ value: [{ MaterialDoc: '500001', MaterialDocYear: '2026' }] }), { status: 200 }));
});
afterEach(() => vi.useRealTimers());
describe('M6 existing SAP transport with reservations', () => {
  it.each(['GRN','SES'])('Automatic-only %s rejects manual posting before reservation or SAP write', async kind => {
    mocks.plant.mockResolvedValue({manual_enabled:false,automatic_enabled:true});
    const action=kind==='SES'?{...api,endpoint:api.endpoint.replace('postGoodsReceipt','postServiceEntrySheet')}:api;
    const request=kind==='SES'?{PostingDate:'2026-12-04',PerformanceDate:'2026-12-03'}:body;
    const result=await executeSapPosting(action,'G1',request);
    expect(result.error).toContain('Automatic posting only');
    expect(mocks.rpc).not.toHaveBeenCalled();expect(mocks.fetch).not.toHaveBeenCalled();
  });
  it('failed server plant verification sends no reservation or SAP write',async()=>{
    mocks.plant.mockRejectedValue(new Error('SAP plant unavailable'));
    expect((await executeSapPosting(api,'G1',body)).error).toContain('SAP plant unavailable');
    expect(mocks.rpc).not.toHaveBeenCalled();expect(mocks.fetch).not.toHaveBeenCalled();
  });

  it('returns the verified DMR print source with SAP documents without extra reads or writes', async () => {
    const dmr = { gate_id: 'G1', gate_status: 'OPEN', ReceivedDate: '2026-12-04', _Item: [{ ItemNo: '10', Material: 'M10' }] };
    mocks.read.mockResolvedValue([dmr]);
    const result = await executeSapPosting(api, 'G1', body, { ...job, mode: 'Automatic' }, true);
    expect(result.receiptSource?.dmr).toEqual(dmr);
    expect(result.documents).toEqual([{ MaterialDoc: '500001', MaterialDocYear: '2026' }]);
    expect(mocks.read).toHaveBeenCalledTimes(1);
    expect(mocks.fetch).toHaveBeenCalledTimes(1);
    expect(mocks.fetch).toHaveBeenCalledWith('/test-proxy/api/odata', expect.objectContaining({ body: JSON.stringify(body) }));
  });
  it('returns the complete wrapped SAP rejection with its HTTP status and preserves duplicate protection', async () => {
    const response = { error: { message: 'No material document returned', code: 'proxy_error', sapBody: { error: { code: 'SABP_BEHV/100', target: '$Parameter/_it', innererror: { timestamp: '20261207080359' } } } } };
    mocks.fetch.mockResolvedValue(new Response(JSON.stringify(response), { status: 400 }));
    const result = await executeSapPosting(api, 'G1', body);
    expect(result.httpStatus).toBe(400);
    expect(JSON.parse(result.responseText ?? '')).toEqual(response);
    expect(result.error).toContain('No material document returned');
    expect(mocks.rpc).toHaveBeenLastCalledWith('receipt_posting_command', expect.objectContaining({ _action: 'finish', _documents: [] }));
    expect(mocks.rpc.mock.calls.at(-1)?.[1]._note).toContain('SABP_BEHV/100');
    expect(mocks.rpc.mock.calls.at(-1)?.[1]._note).toContain('HTTP status: 400');
    expect(mocks.fetch).toHaveBeenCalledTimes(1);
  });
  it('records a clear SAP rejection as not posted so the receipt stays postable', async () => {
    const response = { error: { code: 'sap_error', message: 'Posting period 012 2026 is not open', sapBody: { error: { code: 'M7/053', message: { value: 'Posting period 012 2026 is not open' } } } } };
    mocks.fetch.mockResolvedValue(new Response(JSON.stringify(response), { status: 400 }));
    const result = await executeSapPosting(api, 'G1', body);
    expect(result.ok).toBe(false); expect(result.rejected).toBe(true);
    expect(mocks.rpc.mock.calls.map(call => call[1]._action)).toEqual(['prepare', 'claim', 'fail']);
    expect(mocks.rpc.mock.calls.at(-1)?.[1]._note).toMatch(/^SAP rejected the request; nothing was posted\.\n[\s\S]*M7\/053/);
    expect(result.error).toContain('Correct the cause and post again');
    expect(mocks.fetch).toHaveBeenCalledTimes(1);
  });
  it.each([[500, { error: { code: 'sap_error', message: 'dump', sapBody: { error: { code: 'X' } } } }], [408, { error: { code: 'sap_error', message: 'timeout', sapBody: { error: { code: 'X' } } } }], [401, { error: 'Bad proxy secret' }]])('keeps HTTP %s unconfirmed', async (status, response) => {
    mocks.fetch.mockResolvedValue(new Response(JSON.stringify(response), { status }));
    const result = await executeSapPosting(api, 'G1', body);
    expect(result.rejected).toBe(false);
    expect(mocks.rpc.mock.calls.map(call => call[1]._action)).toEqual(['prepare', 'claim', 'finish']);
    expect(result.error).toContain('Verify the outcome in SAP before retrying');
  });
  it('keeps a lost connection unconfirmed and falls back to the lock when the rejection cannot be saved', async () => {
    mocks.fetch.mockRejectedValueOnce(new TypeError('Failed to fetch'));
    expect((await executeSapPosting(api, 'G1', body)).rejected).toBe(false);
    expect(mocks.rpc.mock.calls.at(-1)?.[1]._action).toBe('finish');
    mocks.rpc.mockClear();
    mocks.fetch.mockResolvedValue(new Response(JSON.stringify({ error: { code: 'sap_error', message: 'x', sapBody: { error: { code: 'X' } } } }), { status: 400 }));
    mocks.rpc.mockImplementation((_name, args) => Promise.resolve(args._action === 'fail' ? { error: { message: 'Invalid posting action' }, data: null } : { error: null, data: { ...job, state: args._action === 'claim' ? 'InFlight' : 'Prepared' } }));
    const result = await executeSapPosting(api, 'G1', body);
    expect(result.rejected).toBe(false);
    expect(mocks.rpc.mock.calls.map(call => call[1]._action)).toEqual(['prepare', 'claim', 'fail', 'finish']);
  });
  it('prepares without sending any SAP request', async () => {
    await prepareSapPosting(api, 'G1', body);
    expect(mocks.fetch).not.toHaveBeenCalled();
    expect(mocks.rpc).toHaveBeenCalledWith('receipt_posting_command', expect.objectContaining({ _action: 'prepare', _body: body }));
  });
  it('preserves the existing endpoint and exact payload for manual posting', async () => {
    const result = await executeSapPosting(api, 'G1', body);
    expect(result.ok).toBe(true);
    expect(mocks.fetch).toHaveBeenCalledExactlyOnceWith('/test-proxy/api/odata', expect.objectContaining({ method: 'POST', body: JSON.stringify(body), headers: expect.objectContaining({ 'x-sap-path': "/sap/service/0001/GateHeader('G1')/postGoodsReceipt" }) }));
    expect(mocks.rpc.mock.calls.map(call => call[1]._action)).toEqual(['prepare', 'claim', 'finish']);
  });
  it('a changed Automatic reservation is not reported as a manual posting success', async () => {
    mocks.rpc.mockResolvedValue({ data: { ...job, mode: 'Automatic' }, error: null });
    expect((await executeSapPosting(api, 'G1', body)).ok).toBe(false);
    expect(mocks.fetch).not.toHaveBeenCalled();
  });
  it('claims final-approved automatic requests through the same transport', async () => {
    await executeSapPosting(api, 'G1', body, { ...job, mode: 'Automatic' }, true);
    expect(mocks.rpc).toHaveBeenCalledWith('receipt_posting_command', expect.objectContaining({ _action: 'claim', _automatic: true, _body: body }));
    expect(mocks.fetch).toHaveBeenCalledTimes(1);
  });
  it('sends no request if another user already reserved it', async () => {
    mocks.rpc.mockImplementation((_name, args) => Promise.resolve(args._action === 'claim' ? { error: { message: 'no duplicate request allowed' } } : { data: job, error: null }));
    expect((await executeSapPosting(api, 'G1', body)).ok).toBe(false);
    expect(mocks.fetch).not.toHaveBeenCalled();
  });
  it('uses a fresh configured SAP read to block a pre-existing document', async () => {
    mocks.read.mockResolvedValue([{ gate_id: 'G1', gate_status: 'GR POSTED' }]);
    expect((await executeSapPosting(api, 'G1', body)).error).toContain('already posted');
    expect(mocks.fetch).not.toHaveBeenCalled();
  });
  it('blocks posting when SAP cannot verify the receipt', async () => {
    mocks.read.mockRejectedValue(new Error('SAP read failed'));
    expect((await executeSapPosting(api, 'G1', body)).error).toContain('SAP read failed');
    expect(mocks.fetch).not.toHaveBeenCalled();
  });
  it('retains ambiguous network failure and never retries it', async () => {
    mocks.fetch.mockRejectedValue(new Error('Connection lost'));
    expect((await executeSapPosting(api, 'G1', body)).error).toContain('Verify the outcome in SAP');
    expect(mocks.fetch).toHaveBeenCalledTimes(1);
    expect(mocks.rpc).toHaveBeenLastCalledWith('receipt_posting_command', expect.objectContaining({ _action: 'finish', _documents: [], _token: 'token' }));
  });
  it('retains SAP success if recording the outcome fails', async () => {
    mocks.rpc.mockImplementation((_name, args) => Promise.resolve(args._action === 'finish' ? { error: { message: 'Database unavailable' } } : { data: job, error: null }));
    const result = await executeSapPosting(api, 'G1', body);
    expect(result.ok).toBe(true); expect(result.bookkeepingWarning).toContain('Another attempt is blocked');
    expect(mocks.fetch).toHaveBeenCalledTimes(1);
  });
  it('blocks a changed DMR received date in an automatic reservation without changing its body or claiming', async () => {
    vi.setSystemTime(new Date(2026, 11, 7, 13, 17));
    mocks.read.mockResolvedValue([{ gate_id: 'G1', gate_status: 'OPEN', ReceivedDate: '2026-12-05' }]);
    const original = structuredClone(body);
    const result = await executeSapPosting(api, 'G1', body, { ...job, mode: 'Automatic' }, true);
    expect(result.ok).toBe(false);
    expect(body).toEqual(original); expect(mocks.rpc).not.toHaveBeenCalled(); expect(mocks.fetch).not.toHaveBeenCalled();
  });
  it('blocks missing received date before saving a reservation', async () => {
    vi.setSystemTime(new Date(2026, 11, 7, 13, 17));
    await expect(prepareSapPosting(api, 'G1', { ...body, PostingDate: '' })).rejects.toThrow('DMR Received Date is required');
    expect(mocks.rpc).not.toHaveBeenCalled();
  });
  it('preserves the DMR received date when midnight passes during the SAP read', async () => {
    mocks.read.mockImplementationOnce(async () => { vi.setSystemTime(new Date(2026, 11, 5, 0, 1)); return [{ gate_id: 'G1', gate_status: 'OPEN', ReceivedDate: '2026-12-04' }]; });
    expect((await executeSapPosting(api, 'G1', body, job)).ok).toBe(true);
    expect(mocks.fetch).toHaveBeenCalledTimes(1);
  });
  it('preserves exact configured JSON mode even with an earlier date', async () => {
    vi.setSystemTime(new Date(2026, 11, 7, 13, 17));
    const exact = { ...api, name: 'Post Mat Doc Against DMR', requestPayloadSource: 'configured' as const };
    expect((await executeSapPosting(exact, 'G1', body)).ok).toBe(true);
    expect(mocks.fetch).toHaveBeenCalledWith('/test-proxy/api/odata', expect.objectContaining({ body: JSON.stringify(body) }));
  });
});