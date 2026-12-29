import { act, cleanup, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { useSapPoLookup } from './useSapPoLookup';

const mocks = vi.hoisted(() => ({
  load: vi.fn(), fetch: vi.fn(),
  connection: { middlewareUrl: 'http://old.example.test', proxySecret: '' },
}));
vi.mock('@/lib/sapConnection', () => ({ ensureSapConnectionLoaded: mocks.load }));
vi.mock('@/hooks/useSapProxy', () => ({
  resolveProxyUrl: () => mocks.connection.middlewareUrl,
  resolveProxySecret: () => mocks.connection.proxySecret,
  describeFetchError: (error: Error) => error.message,
}));
vi.mock('@/lib/sapApisStore', () => ({ useSapApis: () => [{
  name: 'Get PO Details', endpoint: '/sap/example/Items?po={po_number}', rowsPath: 'value',
}] }));
vi.mock('./useBrandLoading', () => ({ useBrandLoading: vi.fn() }));
vi.mock('@/lib/sapCallLog', () => ({ logTag: () => ({}) }));
vi.mock('@/lib/sapSession', () => ({
  getSapSessionHeaders: () => ({}), markSapSessionActive: vi.fn(), markSapSessionExpired: vi.fn(),
}));
vi.mock('@/lib/sapTarget', () => ({
  getSapTargetHeaders: () => ({}),
  fillSapPath: (path: string, values: { po_number: string }) => path.replace('{po_number}', values.po_number),
}));

beforeEach(() => {
  vi.clearAllMocks();
  mocks.connection = { middlewareUrl: 'http://old.example.test', proxySecret: '' };
  mocks.fetch.mockResolvedValue(new Response(JSON.stringify({ value: [{
    Material: '13000470', PoQuantity: 20, OpenQuantity: 20, StorageLocation: 'ST00',
  }] }), { headers: { 'content-type': 'application/json' } }));
  vi.stubGlobal('fetch', mocks.fetch);
});
afterEach(() => { cleanup(); vi.unstubAllGlobals(); });

describe('PO lookup connection readiness', () => {
  it('the shared OCR/manual lookup waits for saved settings and sends the newly loaded secret and URL', async () => {
    let finish!: (loaded: boolean) => void;
    mocks.load.mockReturnValue(new Promise<boolean>((resolve) => { finish = resolve; }));
    const { result } = renderHook(() => useSapPoLookup());
    let request!: Promise<void>;
    act(() => { request = result.current.lookup('410000964'); });
    expect(result.current.loading).toBe(true);
    expect(mocks.load).toHaveBeenCalledTimes(1);
    expect(mocks.fetch).not.toHaveBeenCalled();
    mocks.connection = { middlewareUrl: 'http://saved.example.test', proxySecret: 'test-only-saved-secret' };
    await act(async () => { finish(true); await request; });
    expect(mocks.fetch).toHaveBeenCalledTimes(1);
    expect(mocks.fetch).toHaveBeenCalledWith('http://saved.example.test/api/odata', expect.objectContaining({
      headers: expect.objectContaining({ 'x-proxy-secret': 'test-only-saved-secret', 'x-sap-path': '/sap/example/Items?po=410000964' }),
    }));
    expect(result.current.lines[0]).toMatchObject({ PoQuantity: 20, OpenQuantity: 20, StorageLocation: 'ST00' });
    expect(result.current.loading).toBe(false);
  });

  it('does not dispatch with stale settings if the saved connection read fails', async () => {
    mocks.load.mockResolvedValue(false);
    mocks.connection.proxySecret = 'test-only-stale-secret';
    const { result } = renderHook(() => useSapPoLookup());
    await act(async () => { await result.current.lookup('410000964'); });
    expect(mocks.fetch).not.toHaveBeenCalled();
    expect(result.current.error).toContain('Could not load saved SAP connection settings');
    expect(result.current.loading).toBe(false);
    expect(result.current.lines).toEqual([]);
  });

  it('reset cancels a pending lookup before the saved settings arrive', async () => {
    let finish!: (loaded: boolean) => void;
    mocks.load.mockReturnValue(new Promise<boolean>((resolve) => { finish = resolve; }));
    const { result } = renderHook(() => useSapPoLookup());
    let request!: Promise<void>;
    act(() => { request = result.current.lookup('410000964'); });
    act(() => result.current.reset());
    await act(async () => { finish(true); await request; });
    expect(mocks.fetch).not.toHaveBeenCalled();
    expect(result.current.loading).toBe(false);
    expect(result.current.error).toBeNull();
  });

  it('allows a later retry after connection loading fails', async () => {
    mocks.load.mockResolvedValueOnce(false).mockResolvedValueOnce(true);
    const { result } = renderHook(() => useSapPoLookup());
    await act(async () => { await result.current.lookup('410000964'); });
    expect(mocks.fetch).not.toHaveBeenCalled();
    mocks.connection.proxySecret = 'test-only-saved-secret';
    await act(async () => { await result.current.lookup('410000964'); });
    expect(mocks.fetch).toHaveBeenCalledTimes(1);
    expect(result.current.error).toBeNull();
  });
});