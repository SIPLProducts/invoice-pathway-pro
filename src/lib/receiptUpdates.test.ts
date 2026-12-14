import { act, cleanup, renderHook } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { notifyReceiptUpdate, useReceiptUpdates } from './receiptUpdates';

afterEach(() => { cleanup(); vi.useRealTimers(); vi.clearAllMocks(); });
describe('Receipt workflow refresh notifications', () => {
  it('refreshes an already mounted screen immediately after a local posting update', () => {
    const refresh = vi.fn();
    renderHook(() => useReceiptUpdates(refresh));
    act(() => notifyReceiptUpdate());
    expect(refresh).toHaveBeenCalledTimes(1);
  });
  it('does not refresh for focus, visibility changes, or idle time', () => {
    vi.useFakeTimers();
    const refresh = vi.fn();
    renderHook(() => useReceiptUpdates(refresh));
    act(() => {
      window.dispatchEvent(new Event('focus'));
      document.dispatchEvent(new Event('visibilitychange'));
      vi.advanceTimersByTime(60_000);
    });
    expect(refresh).not.toHaveBeenCalled();
  });
  it('stops listening after leaving the screen', () => {
    const refresh = vi.fn();
    const hook = renderHook(() => useReceiptUpdates(refresh));
    hook.unmount();
    act(() => notifyReceiptUpdate());
    expect(refresh).not.toHaveBeenCalled();
  });
});
