import { describe, expect, it, vi } from 'vitest';
vi.mock('@/integrations/supabase/client', () => ({ supabase: { rpc: vi.fn() } }));
import { automaticPostingReady, postingKind, postingPreflight, postingReferences, postingStatusDetails, type Posting } from './receiptPosting';
import { localSapDate } from './sesPostRequest';
describe('M6 posting rules', () => {
  it('uses GRN and SES methods without treating cancellation as posting', () => {
    expect(postingKind({ endpoint: '/custom/postGoodsReceipt' })).toBe('GRN');
    expect(postingKind({ endpoint: '/custom/postServiceEntrySheet' })).toBe('SES');
    expect(postingKind({ endpoint: '/custom/cancelGoodsReceipt' })).toBeNull();
  });
  const job = { mode: 'Automatic', state: 'Prepared', approval_round: 2 } as Posting;
  it('runs automatic posting only after final approval in the prepared round', () => {
    expect(automaticPostingReady(job, { status: 'Approved', round: 2 })).toBe(true);
    expect(automaticPostingReady(job, { status: 'Pending', round: 2 })).toBe(false);
    expect(automaticPostingReady(job, { status: 'Rejected', round: 2 })).toBe(false);
    expect(automaticPostingReady(job, { status: 'Approved', round: 3 })).toBe(false);
  });
  it.each(['InFlight', 'Uncertain', 'Posted', 'NeedsPreparation', 'Cancelled'])('never automatically retries %s', state => {
    expect(automaticPostingReady({ ...job, state }, { status: 'Approved', round: 2 })).toBe(false);
  });
  it('manual mode never auto-posts', () => expect(automaticPostingReady({ ...job, mode: 'Manual' }, { status: 'Approved', round: 2 })).toBe(false));
  it('blocks automatic dispatch of a manually prepared cancelled GRN in the old approval round', () => {
    const cancelled = { ...job, verified_cancellation: [{}], cancelled_approval_round: 2 } as Posting;
    expect(automaticPostingReady(cancelled, { status: 'Approved', round: 2 })).toBe(false);
    expect(automaticPostingReady({ ...cancelled, approval_round: 3 }, { status: 'Approved', round: 3 })).toBe(true);
  });
  it('blocks GRN duplicates already posted before the app ledger existed', () => {
    expect(postingPreflight('GRN', { GateStatus: 'GR POSTED' }, {})).toContain('already posted');
    expect(postingPreflight('GRN', { MaterialDoc: '500001' }, {})).toContain('already posted');
  });
  it('blocks SES duplicates but permits SES after a GRN', () => {
    const body = { PostingDate: localSapDate() };
    expect(postingPreflight('SES', { GateStatus: 'SES POSTED' }, body)).toContain('already posted');
    expect(postingPreflight('SES', { ServiceEntrySheet: '178' }, body)).toContain('already posted');
    expect(postingPreflight('SES', { GateStatus: 'GR POSTED', MaterialDoc: '500001' }, body)).toBeNull();
  });
  it('requires SES posting to use the current local calendar date, not an old preparation date', () => {
    expect(postingPreflight('SES', {}, { PostingDate: '2000-01-01' })).toContain('no longer today');
    expect(postingPreflight('SES', {}, { PostingDate: localSapDate(), PerformanceDate: '2026-12-04' })).toBeNull();
  });
  it('records identifiers only and does not mark an empty response posted', () => {
    expect(postingReferences([{ MaterialDoc: '500001', MaterialDocYear: '2026', password: 'not-to-store' }])).toEqual([{ material_doc: '500001', material_doc_year: '2026' }]);
    expect(postingReferences([{ GateId: 'G1' }])).toEqual([]);
  });
  it('keeps the original GRN separate from the verified SAP reversal without mutating saved references', () => {
    const job = { documents: [{ material_doc: '5000001831', material_doc_year: '2026' }], verified_cancellation: [{ material_doc: '5000001832', material_doc_year: '2026' }] };
    const before = JSON.stringify(job);
    const values = postingStatusDetails(job, '2007260079').map(detail => detail.value);
    expect(values).toEqual(['2007260079', '5000001831 / 2026', '5000001832 / 2026']);
    expect(JSON.stringify(job)).toBe(before);
    expect(postingStatusDetails({ ...job, verified_cancellation: null }, '2007260079').map(detail => detail.value)).toEqual(['2007260079', '5000001831 / 2026']);
  });
});