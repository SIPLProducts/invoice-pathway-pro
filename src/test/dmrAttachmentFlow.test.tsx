import { act, cleanup, renderHook, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { useDmrAttachment } from '@/hooks/useDmrAttachment';
import { transferInvoice, transferredInvoice } from '@/lib/dmrAttachments';
const mocks = vi.hoisted(() => ({ stage: vi.fn(), finish: vi.fn(), remove: vi.fn(), userId: 'user-a' }));
vi.mock('@/lib/auth', () => ({ useAuth: () => ({ user: { id: mocks.userId } }) }));
vi.mock('@/lib/dmrAttachments', async importOriginal => ({ ...await importOriginal<typeof import('@/lib/dmrAttachments')>(), stageInvoice: mocks.stage, finalizeInvoice: mocks.finish, removeStagedInvoice: mocks.remove }));
const file = new File(['original invoice bytes'], 'invoice.pdf', { type: 'application/pdf' });
const staged = { id: 'attachment-1', file_name: 'invoice.pdf', object_path: 'user-a/attachment-1/invoice', gate_id: null };
beforeEach(() => { localStorage.clear(); mocks.userId = 'user-a'; mocks.stage.mockResolvedValue(staged); mocks.finish.mockResolvedValue({ ...staged, gate_id: 'G123' }); mocks.remove.mockResolvedValue(undefined); });
afterEach(() => { cleanup(); vi.clearAllMocks(); });
describe('DMR attachment lifecycle', () => {
  it.each(['DMR', 'DSR', 'DER'] as const)('retains the real %s link error and retries only the exact saved attachment', async receiptType => {
    mocks.finish.mockRejectedValueOnce({ message: 'Complete invoice upload required', code: 'P0001' });
    const { result } = renderHook(() => useDmrAttachment(receiptType));
    await act(async () => {
      expect(await result.current.finish(result.current.markSaved(staged as never, '2007260138'))).toBe(false);
    });
    expect(result.current.error).toBe('Complete invoice upload required (P0001)');
    expect(result.current.pending?.gateId).toBe('2007260138');
    await act(async () => { await expect(result.current.prepare()).rejects.toThrow('already saved'); });
    await act(async () => { expect(await result.current.retry()).toBe(true); });
    expect(mocks.finish.mock.calls).toEqual([
      ['attachment-1', '2007260138', receiptType], ['attachment-1', '2007260138', receiptType],
    ]);
    expect(mocks.stage).not.toHaveBeenCalled();
  });
  it('retains the exact original OCR file only for its signed-in user', () => {
    const token = transferInvoice('user-a', file);
    expect(transferredInvoice('user-a', token)).toBe(file);
    expect(transferredInvoice('user-b', token)).toBeNull();
    const { result } = renderHook(() => useDmrAttachment(true, token));
    expect(result.current.file).toBe(file);
  });
  it('does not store invoice bytes in browser drafts or recovery storage', async () => {
    const { result } = renderHook(() => useDmrAttachment(true));
    await act(async () => { await result.current.select(file); });
    await act(async () => { await result.current.prepare(); result.current.markSaved(staged as never, 'G123'); });
    expect(localStorage.getItem('dmr.invoicePending.v1:user-a')).toBe('{"id":"attachment-1","gateId":"G123"}');
  });
  it('uploads once across a failed SAP attempt and preserves the original bytes', async () => {
    const { result } = renderHook(() => useDmrAttachment(true));
    await act(async () => { await result.current.select(file); });
    await act(async () => { await result.current.prepare(); await result.current.prepare(); });
    expect(mocks.stage).toHaveBeenCalledTimes(1);
    expect(mocks.stage).toHaveBeenCalledWith(file, 'user-a', 'DMR');
  });
  it('keeps upload failure retryable without recording SAP success', async () => {
    mocks.stage.mockRejectedValueOnce(new Error('Storage unavailable'));
    const { result } = renderHook(() => useDmrAttachment(true));
    await act(async () => { await result.current.select(file); });
    await act(async () => { await expect(result.current.prepare()).rejects.toThrow('Storage unavailable'); });
    expect(result.current.pending).toBeNull();
    expect(mocks.finish).not.toHaveBeenCalled();
    await act(async () => { await result.current.prepare(); });
    expect(mocks.stage).toHaveBeenCalledTimes(2);
  });
  it('retains the exact successful DMR ID when linking fails and retries only finalization after reload', async () => {
    mocks.finish.mockRejectedValueOnce(new Error('Link unavailable'));
    const mounted = renderHook(() => useDmrAttachment(true));
    await act(async () => { await mounted.result.current.select(file); });
    await act(async () => {
      const a = await mounted.result.current.prepare();
      if (!a) throw new Error('Staging missing');
      await mounted.result.current.finish(mounted.result.current.markSaved(a, 'G123'));
    });
    expect(mounted.result.current.pending).toEqual({ id: 'attachment-1', gateId: 'G123' });
    await act(async () => { await expect(mounted.result.current.prepare()).rejects.toThrow('already saved'); });
    mounted.unmount();
    const { result } = renderHook(() => useDmrAttachment(true));
    expect(result.current.pending?.gateId).toBe('G123');
    await act(async () => { expect(await result.current.retry()).toBe(true); });
    expect(mocks.finish.mock.calls).toEqual([['attachment-1', 'G123', 'DMR'], ['attachment-1', 'G123', 'DMR']]);
    expect(mocks.stage).toHaveBeenCalledTimes(1);
    expect(result.current.pending).toBeNull();
    expect(localStorage.getItem('dmr.invoicePending.v1:user-a')).toBeNull();
  });
  it('clears file and pending recovery when the signed-in user changes', async () => {
    const { result, rerender } = renderHook(() => useDmrAttachment(true));
    await act(async () => { await result.current.select(file); result.current.markSaved(staged as never, 'G123'); });
    mocks.userId = 'user-b'; rerender();
    await waitFor(() => expect(result.current.pending).toBeNull());
    expect(result.current.file).toBeNull();
  });
});
describe('multiple DMR originals', () => {
  it('transfers every original only to its owner', () => {
    const second = new File(['page2'], 'page2.png', { type: 'image/png' });
    const token = transferInvoice('user-a', [file, second]);
    const { result } = renderHook(() => useDmrAttachment(true, token));
    expect(result.current.files).toEqual([file, second]);
  });
  it('reuses staged originals after a later upload fails', async () => {
    const second = new File(['page2'], 'page2.png', { type: 'image/png' });
    mocks.stage.mockResolvedValueOnce(staged).mockRejectedValueOnce(new Error('Second upload failed')).mockResolvedValueOnce({ ...staged, id: 'attachment-2' });
    const { result } = renderHook(() => useDmrAttachment(true));
    await act(async () => { await result.current.add([file, second]); });
    await act(async () => { await expect(result.current.prepare()).rejects.toThrow('Second upload failed'); });
    expect(result.current.pending).toBeNull(); expect(mocks.finish).not.toHaveBeenCalled();
    await act(async () => { const rows = await result.current.prepare(); expect(Array.isArray(rows) && rows.map(a => a.id)).toEqual(['attachment-1', 'attachment-2']); });
    expect(mocks.stage.mock.calls.map(call => call[0])).toEqual([file, second, second]);
  });
  it('persists only unfinished links after partial success and resumes after reload', async () => {
    mocks.finish.mockResolvedValueOnce({}).mockRejectedValueOnce(new Error('Link 2 failed')).mockResolvedValueOnce({});
    const mounted = renderHook(() => useDmrAttachment(true));
    await act(async () => {
      const saved = mounted.result.current.markSaved([staged, { ...staged, id: 'attachment-2' }] as never, 'G123');
      expect(await mounted.result.current.finish(saved)).toBe(false);
    });
    expect(JSON.parse(localStorage.getItem('dmr.invoicePending.v1:user-a') || '{}')).toEqual({ id: 'attachment-2', gateId: 'G123', ids: ['attachment-2'] });
    mounted.unmount(); const reloaded = renderHook(() => useDmrAttachment(true));
    await act(async () => { expect(await reloaded.result.current.retry()).toBe(true); });
    expect(mocks.finish.mock.calls).toEqual([['attachment-1','G123','DMR'], ['attachment-2','G123','DMR'], ['attachment-2','G123','DMR']]);
    expect(mocks.stage).not.toHaveBeenCalled(); expect(reloaded.result.current.pending).toBeNull();
  });
  it('appends after cancelled selection and removes one original only', async () => {
    const second = new File(['page2'], 'page2.png', { type: 'image/png' }); const { result } = renderHook(() => useDmrAttachment(true));
    await act(async () => { await result.current.add([file]); });
    await act(async () => { await result.current.add([]); await result.current.add([second]); });
    expect(result.current.files).toEqual([file, second]);
    await act(async () => { await result.current.remove(file); }); expect(result.current.files).toEqual([second]);
  });
});
