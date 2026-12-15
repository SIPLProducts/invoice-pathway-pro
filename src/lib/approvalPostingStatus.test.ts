import { describe, expect, it } from 'vitest';
import { postingReleaseState, sapReceiptPosted } from './approvalPostingStatus';
it('recognizes actual manually posted GRN status and material references', () => {
  expect(sapReceiptPosted({ GateStatus: 'GR POSTED' }, 'GRN')).toBe(true);
  expect(sapReceiptPosted({ MaterialDoc: '5000000151' }, 'GRN')).toBe(true);
  expect(sapReceiptPosted({ GateStatus: 'OPEN', MaterialDoc: '0' }, 'GRN')).toBe(false);
});
it('keeps SES status independent of GRN', () => {
  expect(sapReceiptPosted({ GateStatus: 'GR POSTED' }, 'SES')).toBe(false);
  expect(sapReceiptPosted({ ServiceEntrySheet: '151' }, 'SES')).toBe(true);
  expect(sapReceiptPosted({ GateStatus: 'SES POSTED' }, 'SES')).toBe(true);
});
describe('release of an unconfirmed attempt', () => {
  const now = Date.parse('2026-12-15T08:00:00Z');
  const old = { state: 'Uncertain', updated_at: '2026-12-15T07:50:00Z' };
  it('is ready only when SAP shows no posting and the attempt is at least two minutes old', () => {
    expect(postingReleaseState(old, { gate_id: 'G', gate_status: '' }, 'GRN', now)).toBe('ready');
    expect(postingReleaseState({ state: 'InFlight', updated_at: '2026-12-15T07:57:59Z' }, { gate_id: 'G' }, 'GRN', now)).toBe('ready');
    expect(postingReleaseState({ state: 'Uncertain', updated_at: '2026-12-15T07:58:01Z' }, { gate_id: 'G' }, 'GRN', now)).toBe('wait');
    expect(postingReleaseState({ state: 'Uncertain', updated_at: 'unknown' }, { gate_id: 'G' }, 'GRN', now)).toBe('wait');
  });
  it('never releases when SAP is unreadable or shows the receipt posted', () => {
    expect(postingReleaseState(old, null, 'GRN', now)).toBe('unreadable');
    expect(postingReleaseState(old, { gate_status: 'GR POSTED' }, 'GRN', now)).toBe('posted');
    expect(postingReleaseState(old, { material_doc: '5000000151' }, 'GRN', now)).toBe('posted');
    expect(postingReleaseState(old, { service_entry_sheet: '1000000001' }, 'SES', now)).toBe('posted');
  });
  it('ignores attempts with a known result', () => {
    for (const state of ['Prepared', 'NeedsPreparation', 'Posted', 'Cancelled']) expect(postingReleaseState({ state, updated_at: old.updated_at }, { gate_id: 'G' }, 'GRN', now)).toBe('none');
    expect(postingReleaseState(undefined, { gate_id: 'G' }, 'GRN', now)).toBe('none');
  });
});
