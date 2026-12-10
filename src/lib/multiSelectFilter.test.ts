import { describe, expect, it } from 'vitest';
import { matchesDmrSelections, matchesSelection, toggleSelection } from './multiSelectFilter';

describe('multi-select list filters', () => {
  it('matches either selected plant or role within its filter', () => {
    expect(matchesSelection(['2007', '2008'], ['2008'])).toBe(true);
    expect(matchesSelection(['2007', '2008'], ['2009'])).toBe(false);
    expect(matchesSelection(['approver', 'account'], ['account'])).toBe(true);
  });
  it('empty selection imposes no restriction', () => {
    expect(matchesSelection([], [])).toBe(true);
    expect(matchesDmrSelections({ receipt_type: 'DER', gate_status: 'OPEN' }, [], [], [], 'Plant')).toBe(true);
  });
  it('requires a match across plant, type and status filters', () => {
    const filters: [string[], string[], string[], string] = [['DMR', 'DSR'], ['Open', 'GR Posted'], ['2007', '2008'], 'Plant'];
    expect(matchesDmrSelections({ Plant: '2008', receipt_type: 'DSR', gate_status: 'GR POSTED' }, ...filters)).toBe(true);
    expect(matchesDmrSelections({ Plant: '2009', receipt_type: 'DSR', gate_status: 'GR POSTED' }, ...filters)).toBe(false);
    expect(matchesDmrSelections({ Plant: '2008', receipt_type: 'DER', gate_status: 'GR POSTED' }, ...filters)).toBe(false);
    expect(matchesDmrSelections({ Plant: '2008', receipt_type: 'DMR', gate_status: 'CANCELLED' }, ...filters)).toBe(false);
  });
  it('adds and removes independently without mutating selections', () => {
    const selected = ['2007'];
    expect(toggleSelection(selected, '2008')).toEqual(['2007', '2008']);
    expect(toggleSelection(selected, '2007')).toEqual([]);
    expect(selected).toEqual(['2007']);
  });
});