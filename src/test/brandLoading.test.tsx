import { act, cleanup, renderHook, waitFor } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import { brandLoading, withBrandLoadingPaused } from '@/lib/brandLoading';
import { useBrandLoading } from '@/hooks/useBrandLoading';
import { useSapCreate } from '@/hooks/useSapCreate';
import { useSapUpdate } from '@/hooks/useSapUpdate';
import { useSapItemsBatch } from '@/hooks/useSapItemsBatch';
import { useSapGrnPost } from '@/hooks/useSapGrnPost';
import type { SapApi } from '@/lib/sapApisStore';

vi.mock('@/hooks/useSapProxy', () => ({ resolveProxyUrl: () => 'http://localhost:8080', resolveProxySecret: () => '', describeFetchError: (e: Error) => e.message }));
vi.mock('@/lib/sapSession', () => ({ getSapSessionHeaders: () => ({}), markSapSessionActive: vi.fn(), markSapSessionExpired: vi.fn() }));
vi.mock('@/lib/sapTarget', () => ({ getSapTargetHeaders: () => ({}) }));
vi.mock('@/lib/sapCallLog', () => ({ logTag: () => ({}) }));
vi.mock('@/lib/userScope', () => ({ getUserScope: () => null, plantProperty: () => 'Plant', rowInScope: () => true }));
vi.mock('@/lib/workspaceEdits', () => ({ useWorkspaceEdits: () => {} }));
const transport = vi.hoisted(() => ({ execute: vi.fn(), prepare: vi.fn() }));
vi.mock('@/lib/sapPostingTransport', () => ({ executeSapPosting: transport.execute, prepareSapPosting: transport.prepare }));
const api = { name: 'Test receipt', createEndpoint: '/api/receipt', updateEndpoint: '/api/receipt/{GateId}', endpoint: '/sap/postGoodsReceipt', status: 'Active' } as SapApi;

afterEach(() => { cleanup(); vi.unstubAllGlobals(); expect(brandLoading.getSnapshot()).toBeNull(); });

it('clears active loading when a screen completes or unmounts', () => {
  const { rerender, unmount } = renderHook(({ busy }) => useBrandLoading(busy, 'Loading records…'), { initialProps: { busy: true } });
  expect(brandLoading.getSnapshot()).toBe('Loading records…');
  rerender({ busy: false }); expect(brandLoading.getSnapshot()).toBeNull();
  rerender({ busy: true }); unmount(); expect(brandLoading.getSnapshot()).toBeNull();
});

it('keeps independent reads active and gives posting progress priority', () => {
  const read = brandLoading.start('Loading records…');
  const post = brandLoading.start('Posting GRN…', 20);
  expect(brandLoading.getSnapshot()).toBe('Posting GRN…');
  post(); expect(brandLoading.getSnapshot()).toBe('Loading records…');
  post(); read(); expect(brandLoading.getSnapshot()).toBeNull();
});

it.each(['resolve', 'reject'])('hides the spinner before a result/confirmation dialog and releases its pause on %s', async outcome => {
  const stop = brandLoading.start('Saving…', 10);
  try {
    await withBrandLoadingPaused(async () => {
      expect(brandLoading.getSnapshot()).toBeNull();
      stop();
      if (outcome === 'reject') throw new Error('Dialog failed');
    });
  } catch (error) { expect((error as Error).message).toBe('Dialog failed'); }
  expect(brandLoading.getSnapshot()).toBeNull();
});

it.each(['success', 'failure', 'network', 'timeout'])('closes the Save DMR spinner after %s response', async outcome => {
  let complete: ((value: Response) => void) | undefined;
  let reject: ((reason: Error) => void) | undefined;
  vi.stubGlobal('fetch', vi.fn(() => new Promise<Response>((resolve, fail) => { complete = resolve; reject = fail; })));
  const { result } = renderHook(() => useSapCreate(api));
  let pending: ReturnType<typeof result.current.submit> | undefined;
  act(() => { pending = result.current.submit({ GateId: '2007260151' }); });
  expect(brandLoading.getSnapshot()).toBe('Saving receipt in SAP…');
  await act(async () => {
    if (outcome === 'network') reject?.(new Error('Connection lost'));
    else if (outcome === 'timeout') reject?.(new DOMException('Timed out', 'AbortError'));
    else complete?.(new Response(JSON.stringify(outcome === 'success' ? { GateId: '2007260151' } : { error: { message: 'SAP refused' } }), { status: outcome === 'success' ? 200 : 400 }));
    const response = await pending;
    expect(response?.ok).toBe(outcome === 'success');
    if (outcome === 'success') expect(response?.data?.GateId).toBe('2007260151');
  });
  expect(result.current.loading).toBe(false);
  expect(brandLoading.getSnapshot()).toBeNull();
});

it.each(['header', 'lines'])('closes the %s update spinner after a rejected SAP response', async kind => {
  let complete: ((response: Response) => void) | undefined;
  vi.stubGlobal('fetch', vi.fn(() => new Promise<Response>(resolve => { complete = resolve; })));
  const { result } = renderHook(() => ({ header: useSapUpdate(api), lines: useSapItemsBatch(api) }));
  let pending: Promise<unknown> | undefined;
  act(() => { pending = kind === 'header' ? result.current.header.submit({ GateId: '2007260151' }, { Remarks: 'Updated' }) : result.current.lines.submit({ gateId: '2007260151', items: [{ item_no: '10', Quantity: 2 }] }); });
  expect(brandLoading.getSnapshot()).toBe(kind === 'header' ? 'Updating header in SAP…' : 'Updating line items in SAP…');
  await act(async () => { complete?.(new Response(JSON.stringify({ error: { message: 'SAP refused' } }), { status: 400 })); await pending; });
  expect(brandLoading.getSnapshot()).toBeNull();
});

it.each([true, false])('closes the posting spinner when SAP reports success=%s', async ok => {
  let finish: ((response: { ok: boolean }) => void) | undefined;
  transport.execute.mockImplementation(() => new Promise(resolve => { finish = resolve; }));
  const { result } = renderHook(() => useSapGrnPost(api));
  let pending: ReturnType<typeof result.current.post> | undefined;
  act(() => { pending = result.current.post('2007260151', {}); });
  expect(brandLoading.getSnapshot()).toBe('Posting receipt in SAP…');
  await act(async () => { finish?.({ ok }); expect((await pending)?.ok).toBe(ok); });
  await waitFor(() => expect(brandLoading.getSnapshot()).toBeNull());
});