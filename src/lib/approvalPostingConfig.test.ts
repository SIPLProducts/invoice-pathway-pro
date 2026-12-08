import { describe, expect, it, vi } from 'vitest';
import { postingConfigRows, saveApprovalPostingConfigs } from './approvalPostingConfig';

const { rpc } = vi.hoisted(() => ({ rpc: vi.fn(async () => ({ error: null })) }));
vi.mock('@/integrations/supabase/client', () => ({ supabase: { rpc } }));

describe('posting row selections', () => {
  it('keeps GRN Automatic and SES Manual independent', () => {
    expect(postingConfigRows([{ posting_kind: 'GRN', posting_mode: 'Automatic' }, { posting_kind: 'SES', posting_mode: 'Manual' }])).toEqual([
      { posting_kind: 'GRN', posting_mode: 'Automatic' }, { posting_kind: 'SES', posting_mode: 'Manual' },
    ]);
  });
  it('represents Manual screens without inventing a SAP target', async () => {
    await saveApprovalPostingConfigs('plant', 'DMR', [{ posting_kind: 'Manual', posting_mode: 'Manual' }, { posting_kind: 'SES', posting_mode: 'Automatic' }]);
    expect(rpc).toHaveBeenCalledWith('save_approval_posting_configs', { _plant: 'plant', _type: 'DMR', _rows: [{ posting_kind: 'SES', posting_mode: 'Automatic' }] });
    expect(postingConfigRows([{ posting_kind: 'Manual', posting_mode: 'Manual' }])).toEqual([]);
  });
  it('never makes a Manual target automatic', () => {
    expect(() => postingConfigRows([{ posting_kind: 'Manual', posting_mode: 'Automatic' }])).toThrow('Manual screens cannot post automatically');
  });
  it('rejects duplicate targets', () => {
    expect(() => postingConfigRows([{ posting_kind: 'GRN', posting_mode: 'Manual' }, { posting_kind: 'GRN', posting_mode: 'Automatic' }])).toThrow('Only one GRN row');
  });
});