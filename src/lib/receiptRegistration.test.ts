import { beforeEach, expect, it, vi } from 'vitest';
const mocks = vi.hoisted(() => ({ insert: vi.fn(), read: vi.fn(), rpc: vi.fn() }));
vi.mock('@/integrations/supabase/client', () => ({ supabase: { from: () => ({ insert: mocks.insert, select: () => ({ eq: () => ({ maybeSingle: mocks.read }) }) }), rpc: mocks.rpc } }));
import { ensureReceiptType, readPendingReceiptRegistration, receiptRegistrationKey } from './receiptRegistration';
import { finalizeInvoice } from './dmrAttachments';
beforeEach(() => { vi.resetAllMocks(); localStorage.clear(); mocks.insert.mockResolvedValue({ error: null }); });
it.each(['DMR', 'DSR', 'DER'] as const)('registers exact selected %s type, never a SAP payload field', async type => {
  await expect(ensureReceiptType('2007260126', type)).resolves.toBe(false);
  expect(mocks.insert).toHaveBeenCalledExactlyOnceWith({ gate_id: '2007260126', receipt_type: type });
});
it('accepts a duplicate only when the saved type is DSR', async () => {
  mocks.insert.mockResolvedValue({ error: { code: '23505' } }); mocks.read.mockResolvedValue({ data: { receipt_type: 'DSR' }, error: null });
  await expect(ensureReceiptType('2007260126', 'DSR')).resolves.toBe(true);
  mocks.read.mockResolvedValue({ data: { receipt_type: 'DMR' }, error: null });
  await expect(ensureReceiptType('2007260126', 'DSR')).rejects.toThrow('already registered as DMR, not DSR');
});
it('does not treat unreadable or denied classification as a matching duplicate', async () => {
  mocks.insert.mockResolvedValue({ error: { code: '23505' } }); mocks.read.mockResolvedValue({ data: null, error: null });
  await expect(ensureReceiptType('2007260127', 'DSR')).rejects.toThrow('could not be verified');
  mocks.insert.mockResolvedValue({ error: { code: '42501', message: 'permission denied' } });
  await expect(ensureReceiptType('2007260127', 'DSR')).rejects.toEqual({ code: '42501', message: 'permission denied' });
});
it('blocks attachment finalization for a conflicting saved type without calling the RPC', async () => {
  mocks.insert.mockResolvedValue({ error: { code: '23505' } }); mocks.read.mockResolvedValue({ data: { receipt_type: 'DMR' }, error: null });
  await expect(finalizeInvoice('attachment', '2007260127', 'DSR')).rejects.toThrow('not DSR');
  expect(mocks.rpc).not.toHaveBeenCalled();
});
it('recovery stores only identifiers and cannot resume another user or type', () => {
  localStorage.setItem(receiptRegistrationKey('user-a', 'DSR'), JSON.stringify({ gateId: '2007260126', receiptType: 'DSR' }));
  expect(readPendingReceiptRegistration(localStorage, 'user-a', 'DSR')).toEqual({ gateId: '2007260126', receiptType: 'DSR' });
  expect(readPendingReceiptRegistration(localStorage, 'user-a', 'DMR')).toBeNull();
  expect(readPendingReceiptRegistration(localStorage, 'user-b', 'DSR')).toBeNull();
});