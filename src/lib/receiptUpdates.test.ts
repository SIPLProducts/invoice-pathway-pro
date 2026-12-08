import { act, cleanup, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
const mocks = vi.hoisted(() => ({ limit: vi.fn() }));
vi.mock('@/integrations/supabase/client', () => ({ supabase: { from: () => ({ select: () => ({ order: () => ({ limit: mocks.limit }) }) }) } }));
import { notifyReceiptUpdate, useReceiptUpdates } from './receiptUpdates';
beforeEach(() => { vi.useFakeTimers(); mocks.limit.mockResolvedValue({ data: [{ id: 'receipt-1', updated_at: '2026-12-08T01:00:00Z' }], error: null }); });
afterEach(() => { cleanup(); vi.useRealTimers(); vi.clearAllMocks(); });
describe('Receipt workflow refresh notifications', () => {
  it('refreshes an already mounted screen immediately after a local posting update', () => {
    const refresh = vi.fn();
    renderHook(() => useReceiptUpdates(refresh));
    act(() => notifyReceiptUpdate());
    expect(refresh).toHaveBeenCalledTimes(1);
  });
  it('refreshes when another signed-in user changes approval or posting status', async () => {
    const refresh = vi.fn();
    renderHook(() => useReceiptUpdates(refresh));
    await act(async () => { await Promise.resolve(); });
    expect(refresh).not.toHaveBeenCalled();
    mocks.limit.mockResolvedValue({ data: [{ id: 'receipt-1', updated_at: '2026-12-08T01:01:00Z' }], error: null });
    await act(async () => { await vi.advanceTimersByTimeAsync(10000); });
    expect(refresh).toHaveBeenCalledTimes(1);
  });
  it('does not refresh unchanged records and stops listening after leaving the screen', async () => {
    const refresh = vi.fn();
    const hook = renderHook(() => useReceiptUpdates(refresh));
    await act(async () => { await vi.advanceTimersByTimeAsync(10000); });
    expect(refresh).not.toHaveBeenCalled();
    hook.unmount();
    act(() => notifyReceiptUpdate());
    expect(refresh).not.toHaveBeenCalled();
  });
});
