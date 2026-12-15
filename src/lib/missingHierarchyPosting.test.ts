import { describe, expect, it } from 'vitest';
import { missingHierarchyPosting } from './missingHierarchyPosting';

const gate = '2008260142';
const row = { GateId: gate, Plant: '2008', GateStatus: '' };
describe('no-hierarchy manual guidance', () => {
  it.each([['DMR', '/grn/new'], ['DSR', '/ses/new']])('%s opens the correct manual screen for an unsubmitted receipt', (type, path) => {
    expect(missingHierarchyPosting(type, gate, row, [], undefined, true)).toEqual({ reason: '', path: `${path}?gate=${gate}` });
  });
  it('does not guess a DER target', () => expect(missingHierarchyPosting('DER', gate, row, [], undefined, true).path).toBeNull());
  it('requires a verified source receipt', () => expect(missingHierarchyPosting('DMR', gate, null, [], undefined, true).path).toBeNull());
  it('requires posting permission', () => expect(missingHierarchyPosting('DSR', gate, row, [], undefined, false).path).toBeNull());
  it.each(['Pending', 'Rejected', 'Approved'])('does not bypass an existing %s approval', status => {
    expect(missingHierarchyPosting('DMR', gate, row, [], status, true).path).toBeNull();
  });
  it.each([['DMR', 'GR POSTED'], ['DSR', 'SES POSTED']])('blocks SAP-posted %s', (type, status) => {
    expect(missingHierarchyPosting(type, gate, { ...row, GateStatus: status }, [], undefined, true).path).toBeNull();
  });
  it.each(['Posted', 'InFlight', 'Uncertain', 'Cancelled'])('blocks a saved %s attempt', state => {
    expect(missingHierarchyPosting('DMR', gate, row, [{ kind: 'GRN', state, verified_cancellation: null }], undefined, true).path).toBeNull();
  });
});