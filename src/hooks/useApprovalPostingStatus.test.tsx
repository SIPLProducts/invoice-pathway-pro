import { cleanup, renderHook, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { useApprovalPostingStatus } from './useApprovalPostingStatus';
import type { SapApi } from '@/lib/sapApisStore';
import type { Approval } from '@/lib/receiptApprovals';
const mocks = vi.hoisted(() => ({ read: vi.fn(), actor: vi.fn() }));
vi.mock('@/lib/sapConfiguredRead', () => ({ readSapScoped: mocks.read }));
vi.mock('@/lib/receiptApprovals', () => ({ receiptActorAllowed: mocks.actor }));
const api = { name: 'Get DMR List', method: 'GET', status: 'Active', endpoint: '/sap/service/0001/Headers?$filter=Plant%20eq%20%272007%27', rowKey: 'GateId', childKey: 'Lines' } as SapApi;
const approval = { gate_id: '2007260151', status: 'Approved', role_ids: ['r'], updated_at: '1' } as Approval;
beforeEach(() => { vi.clearAllMocks(); mocks.actor.mockResolvedValue(true); mocks.read.mockResolvedValue([{ GateId: '2007260151', Plant: '2007', GateStatus: 'GR POSTED', MaterialDoc: '5000000151' }]); });
afterEach(cleanup);
it('uses the complete configured scoped read and preserves filters while expanding items', async () => {
  const { result } = renderHook(() => useApprovalPostingStatus('2007260151', approval, [api], 0));
  await waitFor(() => expect(result.current.loading).toBe(false));
  expect(result.current.row?.MaterialDoc).toBe('5000000151');
  expect(result.current.actorAllowed).toBe(true);
  const path = new URL(mocks.read.mock.calls[0][1], 'https://example.test');
  expect(path.searchParams.get('$filter')).toBe("Plant eq '2007'");
  expect(path.searchParams.get('$expand')).toBe('Lines');
  expect(mocks.read.mock.calls[0][2]).toBeInstanceOf(AbortSignal);
});
it('fails closed when a later page fails instead of reporting not posted', async () => {
  mocks.read.mockRejectedValue(new Error('Later page failed'));
  const { result } = renderHook(() => useApprovalPostingStatus('2007260151', approval, [api], 0));
  await waitFor(() => expect(result.current.loading).toBe(false));
  expect(result.current.row).toBeNull(); expect(result.current.error).toBe('Later page failed');
});
it('rejects receipts absent from the scoped result', async () => {
  mocks.read.mockResolvedValue([{ GateId: '2008260151', Plant: '2008' }]);
  const { result } = renderHook(() => useApprovalPostingStatus('2007260151', approval, [api], 0));
  await waitFor(() => expect(result.current.loading).toBe(false));
  expect(result.current.row).toBeNull(); expect(result.current.actorAllowed).toBe(false);
});
it('aborts stale checks and refreshes with a new version', async () => {
  const { result, rerender, unmount } = renderHook(({ version }) => useApprovalPostingStatus('2007260151', approval, [api], version), { initialProps: { version: 0 } });
  await waitFor(() => expect(result.current.loading).toBe(false));
  const firstSignal = mocks.read.mock.calls[0][2] as AbortSignal;
  rerender({ version: 1 });
  await waitFor(() => expect(mocks.read).toHaveBeenCalledTimes(2));
  expect(firstSignal.aborted).toBe(true);
  const secondSignal = mocks.read.mock.calls[1][2] as AbortSignal;
  unmount(); expect(secondSignal.aborted).toBe(true);
});