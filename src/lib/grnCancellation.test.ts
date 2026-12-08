import { describe, expect, it, vi } from 'vitest';
const mocks = vi.hoisted(() => ({ invoke: vi.fn(), notify: vi.fn() }));
vi.mock('@/integrations/supabase/client', () => ({ supabase: { functions: { invoke: mocks.invoke } } }));
vi.mock('./receiptUpdates', () => ({ notifyReceiptUpdate: mocks.notify }));
import { verifiedGrnReversals } from '../../supabase/functions/_shared/grnCancellation';
import { verifyGrnCancellation } from './grnCancellation';
const gate = '2007260084';
const original = { material_doc: '5000001826', material_doc_year: '2026' };
const reversal = { GateId: gate, MaterialDoc: '5000001827', MaterialDocYear: '2026', CancelRefDoc: '5000001826', CancelRefYear: '2026' };
describe('verified GRN reversal contract', () => {
  it('matches the actual DMR, original document/year and distinct reversal', () => {
    expect(verifiedGrnReversals(gate, [original], [reversal])).toEqual([{ gate_id: gate, material_doc: '5000001827', material_doc_year: '2026', cancel_ref_doc: '5000001826', cancel_ref_year: '2026' }]);
  });
  it.each([{ ...reversal, GateId: 'OTHER' }, { ...reversal, CancelRefYear: '2025' }, { ...reversal, CancelRefDoc: 'OTHER' }, { ...reversal, MaterialDoc: '5000001826' }, { ...reversal, MaterialDocYear: '0' }])('rejects wrong Gate/reference/year or missing reversal identifiers', row => {
    expect(() => verifiedGrnReversals(gate, [original], [row])).toThrow();
  });
  it('blocks absent or ambiguous reversals', () => {
    expect(() => verifiedGrnReversals(gate, [original], [])).toThrow();
    expect(() => verifiedGrnReversals(gate, [original], [reversal, { ...reversal, MaterialDoc: '5000001828' }])).toThrow('unambiguous');
  });
  it('deduplicates reversal items, not distinct documents', () => {
    expect(verifiedGrnReversals(gate, [original], [reversal, { ...reversal, MaterialDocItem: '2' }])).toHaveLength(1);
  });
  it('blocks a later active GRN', () => {
    expect(() => verifiedGrnReversals(gate, [original], [reversal, { GateId: gate, MaterialDoc: '5000001829', MaterialDocYear: '2026' }])).toThrow('active');
  });
  it('blocks a reversal of the reversal', () => {
    expect(() => verifiedGrnReversals(gate, [original], [reversal, { ...reversal, MaterialDoc: '5000001828', CancelRefDoc: '5000001827' }])).toThrow('conflicting');
  });
  it('requires every original document to be reversed', () => {
    expect(() => verifiedGrnReversals(gate, [original, { ...original, material_doc: '5000001830' }], [reversal])).toThrow();
  });
  it('sends only the Gate ID to server verification and refreshes only success', async () => {
    mocks.invoke.mockResolvedValueOnce({ data: { verified: true }, error: null });
    await verifyGrnCancellation(gate);
    expect(mocks.invoke).toHaveBeenCalledWith('verify-grn-cancellation', { body: { gateId: gate } });
    expect(mocks.notify).toHaveBeenCalledTimes(1);
    mocks.invoke.mockResolvedValueOnce({ data: { verified: false }, error: null });
    await expect(verifyGrnCancellation(gate)).rejects.toThrow('not verified');
    expect(mocks.notify).toHaveBeenCalledTimes(1);
  });
});