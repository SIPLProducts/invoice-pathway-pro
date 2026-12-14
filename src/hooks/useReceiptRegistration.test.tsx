import { act, cleanup, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
const record = vi.hoisted(() => vi.fn());
vi.mock('@/lib/receiptHistory', () => ({ recordReceiptEvent: record }));
import { useReceiptRegistration } from './useReceiptRegistration';
beforeEach(() => { localStorage.clear(); record.mockReset(); });
afterEach(cleanup);
it.each(['DMR', 'DSR', 'DER'] as const)('retains failed %s registration across reload and retries only the exact saved identifier/type', async type => {
  record.mockResolvedValueOnce(false).mockResolvedValueOnce(true);
  const first = renderHook(() => useReceiptRegistration('user-a', type));
  await act(async () => { const saved = first.result.current.markSaved('2007260126'); expect(await first.result.current.finish(saved)).toBe(false); });
  first.unmount();
  const second = renderHook(() => useReceiptRegistration('user-a', type));
  expect(second.result.current.pending).toEqual({ gateId: '2007260126', receiptType: type });
  await act(async () => { expect(await second.result.current.retry()).toBe(true); });
  expect(record.mock.calls).toEqual([['2007260126', 'created', { type }, type], ['2007260126', 'created', { type }, type]]);
  expect(second.result.current.pending).toBeNull();
  expect(localStorage.length).toBe(0);
});