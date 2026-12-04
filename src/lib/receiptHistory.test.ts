import { beforeEach, expect, it, vi } from 'vitest';
const mocks = vi.hoisted(() => ({ insert: vi.fn(), warning: vi.fn() }));
vi.mock('@/integrations/supabase/client', () => ({ supabase: { from: () => ({ insert: mocks.insert }) } }));
vi.mock('sonner', () => ({ toast: { warning: mocks.warning } }));
import { recordReceiptEvent } from './receiptHistory';
beforeEach(() => { vi.clearAllMocks(); });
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
