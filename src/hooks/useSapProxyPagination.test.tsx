import { act, cleanup, renderHook, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { useSapProxy } from './useSapProxy';
import type { SapApi } from '@/lib/sapApisStore';
import { buildSchemaFromApi } from '@/lib/sapApiSchemas';

vi.mock('@/lib/sapConnection', () => ({
  ensureSapConnectionLoaded: vi.fn(),
  getSapConnection: () => ({ middlewareUrl: 'http://localhost:8080', sapHost: 'https://sap.example.test' }),
  useSapConnection: () => ({ middlewareUrl: 'http://localhost:8080' }),
}));
vi.mock('@/lib/userScope', () => ({ useUserScope: () => null, scopeKey: () => '', scopeRows: (rows: unknown[]) => rows }));
vi.mock('@/lib/sapSession', () => ({ useSapSession: () => null, getSapSessionHeaders: () => ({}), markSapSessionActive: vi.fn(), markSapSessionExpired: vi.fn() }));
vi.mock('@/lib/sapCallLog', () => ({ logTag: () => ({}) }));
vi.mock('@/lib/receiptUpdates', () => ({ useReceiptUpdates: vi.fn() }));
const endpoint = '/sap/opu/odata4/sap/zsb_gate_entry_o4/srvd_a2x/sap/zsd_gate_entry/0001/GateHeader?$expand=_Item';
const api = { name: 'Get DMR List', endpoint, method: 'GET', status: 'Active', baseUrl: 'https://sap.example.test', rowKey: 'GateId' } as SapApi;
const schema = buildSchemaFromApi(api);
const fetchMock = vi.fn();
const response = (data: unknown, status = 200) => new Response(JSON.stringify(data), { status });
beforeEach(() => { fetchMock.mockReset(); vi.stubGlobal('fetch', fetchMock); });
afterEach(() => { cleanup(); vi.unstubAllGlobals(); });

describe('All DMR complete reads', () => {
  it('loads 100 + 100 + 1 records with expanded items and stops when nextLink is absent; Refresh restarts the full read', async () => {
    const pages = () => {
      fetchMock.mockResolvedValueOnce(response({ value: Array.from({ length: 100 }, (_, i) => ({ GateId: String(i), _Item: [{ Quantity: i }] })), '@odata.nextLink': 'GateHeader?$expand=_Item&$skiptoken=100' }))
        .mockResolvedValueOnce(response({ value: Array.from({ length: 100 }, (_, i) => ({ GateId: String(i + 100) })), '@odata.nextLink': 'GateHeader?$expand=_Item&$skiptoken=200' }))
        .mockResolvedValueOnce(response({ value: [{ GateId: '200', _Item: [{ Quantity: 7 }] }] }));
    };
    pages();
    const { result } = renderHook(() => useSapProxy(api, schema, true));
    await waitFor(() => expect(result.current.rows).toHaveLength(201));
    expect(result.current.rows[200]).toEqual({ GateId: '200', _Item: [{ Quantity: 7 }] });
    expect(fetchMock).toHaveBeenCalledTimes(3);
    expect(fetchMock.mock.calls.map(call => call[1].headers['x-sap-path'])).toEqual([endpoint, endpoint + '&$skiptoken=100', endpoint + '&$skiptoken=200']);
    expect(fetchMock.mock.calls.every(call => call[0] === 'http://localhost:8080/api/odata' && call[1].credentials === 'omit')).toBe(true);
    pages();
    act(() => result.current.refresh());
    await waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(6));
    await waitFor(() => expect(result.current.loading).toBe(false));
    expect(result.current.rows).toHaveLength(201);
  });
  it('keeps final-page records when there is no nextLink', async () => {
    fetchMock.mockResolvedValue(response({ value: [{ GateId: 'last' }] }));
    const { result } = renderHook(() => useSapProxy(api, schema, true));
    await waitFor(() => expect(result.current.rows).toEqual([{ GateId: 'last' }]));
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });
  it('does not publish partial rows when a later page fails', async () => {
    fetchMock.mockResolvedValueOnce(response({ value: [{ GateId: 'first' }], '@odata.nextLink': 'GateHeader?$expand=_Item&$skiptoken=100' }))
      .mockResolvedValueOnce(response({ error: { message: 'Later page unavailable' } }, 503));
    const { result } = renderHook(() => useSapProxy(api, schema, true));
    await waitFor(() => expect(result.current.error?.message).toBe('Later page unavailable'));
    expect(result.current.rows).toEqual([]);
    expect(result.current.lastFetched).toBeNull();
  });
  it('leaves non-opted-in proxy consumers on their original transport', async () => {
    fetchMock.mockResolvedValue(response({ value: [{ GateId: 'legacy' }] }));
    const { result } = renderHook(() => useSapProxy(api, schema));
    await waitFor(() => expect(result.current.rows).toHaveLength(1));
    expect(fetchMock.mock.calls[0]?.[0]).toBe('http://localhost:8080/api/gate/headers');
  });
});