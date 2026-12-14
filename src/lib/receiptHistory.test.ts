import { beforeEach, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({ range: vi.fn(), eq: vi.fn(), filter: vi.fn(), insert: vi.fn(), warning: vi.fn(), readType: vi.fn(), existingEvent: vi.fn(), notify: vi.fn() }));
vi.mock('@/integrations/supabase/client', () => ({ supabase: { from: () => {
  const chain = { eq: (...args: unknown[]) => { mocks.eq(...args); return chain; }, in: (...args: unknown[]) => { mocks.filter(...args); return chain; }, order: () => chain, range: mocks.range, maybeSingle: mocks.readType, limit: mocks.existingEvent };
  return { insert: mocks.insert, select: () => chain };
} } }));
vi.mock('./receiptUpdates', () => ({ notifyReceiptUpdate: mocks.notify }));
vi.mock('sonner', () => ({ toast: { warning: mocks.warning } }));
import { loadSapReceiptHistory, recordReceiptEvent } from './receiptHistory';

beforeEach(() => vi.resetAllMocks());

it('failed history resolves without throwing or undoing SAP', async () => {
  mocks.insert.mockRejectedValue(new Error('offline'));
  await expect(recordReceiptEvent('1', 'grn_posted')).resolves.toBe(false);
  expect(mocks.warning).toHaveBeenCalledTimes(1);
});
it('records type then event under the returned Gate ID', async () => {
  mocks.insert.mockResolvedValue({error:null});
  expect(await recordReceiptEvent('2', 'created', {type:'DER'}, 'DER')).toBe(true);
  expect(mocks.insert.mock.calls).toEqual([[{gate_id:'2',receipt_type:'DER'}],[{gate_id:'2',event:'created',summary:{type:'DER'}}]]);
});
it('a matching DSR retry preserves the original creation event and refreshes receipt views', async () => {
  mocks.insert.mockResolvedValue({ error: { code: '23505' } });
  mocks.readType.mockResolvedValue({ data: { receipt_type: 'DSR' }, error: null });
  mocks.existingEvent.mockResolvedValue({ data: [{ id: 'original-created' }], error: null });
  expect(await recordReceiptEvent('2007260126', 'created', { type: 'DSR' }, 'DSR')).toBe(true);
  expect(mocks.insert).toHaveBeenCalledTimes(1);
  expect(mocks.notify).toHaveBeenCalledTimes(1);
});
it('a DMR/DSR conflict never adds false creation history and shows the precise reason', async () => {
  mocks.insert.mockResolvedValue({ error: { code: '23505' } });
  mocks.readType.mockResolvedValue({ data: { receipt_type: 'DMR' }, error: null });
  expect(await recordReceiptEvent('2007260127', 'created', { type: 'DSR' }, 'DSR')).toBe(false);
  expect(mocks.insert).toHaveBeenCalledTimes(1);
  expect(mocks.notify).not.toHaveBeenCalled();
  expect(mocks.warning.mock.calls[0][1].description).toContain('already registered as DMR, not DSR');
});

it('reads every page for the selected DMR including cancellation verification and retains actual references', async () => {
  const original = { id: 'posted', event: 'grn_posted', summary: { material_doc: '5000001831', material_doc_year: '2026' } };
  const verified = { id: 'verified', event: 'grn_cancellation_verified', summary: { reversals: [{ material_doc: '5000001832', material_doc_year: '2026' }] } };
  mocks.range.mockResolvedValueOnce({ data: Array.from({ length: 1000 }, (_, index) => ({ ...original, id: String(index) })), error: null }).mockResolvedValueOnce({ data: [verified], error: null });
  const history = await loadSapReceiptHistory('2007260079');
  expect(history).toHaveLength(1001);
  expect(history[1000]).toEqual(verified);
  expect(mocks.eq).toHaveBeenCalledWith('gate_id', '2007260079');
  expect(mocks.filter).toHaveBeenCalledWith('event', ['grn_posted', 'grn_cancelled', 'grn_cancellation_verified', 'ses_posted']);
  expect(mocks.range.mock.calls).toEqual([[0, 999], [1000, 1999]]);
});

it('does not report partial history when a later page fails', async () => {
  mocks.range.mockResolvedValueOnce({ data: Array.from({ length: 1000 }, () => ({ id: 'saved' })), error: null }).mockResolvedValueOnce({ data: null, error: new Error('SAP history read unavailable') });
  await expect(loadSapReceiptHistory('2007260079')).rejects.toThrow('SAP history read unavailable');
});