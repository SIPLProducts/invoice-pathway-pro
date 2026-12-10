import { describe, expect, it } from 'vitest';
import { matchesDmrPlant, statusColumnPath } from './dmrPlantFilter';
import { receiptMatches } from './receiptWorklist';
describe('All DMR Plant filtering', () => {
  const rows = [
    { gate_id: 'G1', Plant: '0056', gate_status: 'Open', receipt_type: 'DMR' },
    { gate_id: 'G2', Plant: '0088', gate_status: 'Open', receipt_type: 'DMR' },
    { gate_id: 'G3', Plant: '0056', gate_status: 'GR Posted', receipt_type: 'DMR' },
  ];
  it('matches exact trimmed Plant identifiers without removing leading zeros', () => {
    expect(rows.filter(row => matchesDmrPlant(row, 'Plant', '0056')).map(row => row.gate_id)).toEqual(['G1', 'G3']);
    expect(matchesDmrPlant({ Plant: ' 0056 ' }, 'Plant', '0056')).toBe(true);
    expect(matchesDmrPlant({ Plant: '56' }, 'Plant', '0056')).toBe(false);
  });
  it('combines Plant and status before paging all matches', () => {
    const many = Array.from({ length: 60 }, (_, i) => ({ ...rows[i % 3], gate_id: `G${i}` }));
    const matches = many.filter(row => matchesDmrPlant(row, 'Plant', '0056') && receiptMatches(row, 'DMR', 'Open'));
    expect(matches).toHaveLength(20);
    expect(matches.slice(10, 20).map(row => row.gate_id)).toEqual(['G30', 'G33', 'G36', 'G39', 'G42', 'G45', 'G48', 'G51', 'G54', 'G57']);
    expect(rows.filter(row => matchesDmrPlant(row, 'Plant', 'All'))).toHaveLength(3);
  });
  it('resolves configured status paths for History placement', () => {
    expect(statusColumnPath([{ path: 'Plant' }, { path: 'GateStatus' }])).toBe('GateStatus');
    expect(statusColumnPath([{ path: 'gate_status' }])).toBe('gate_status');
    expect(statusColumnPath([{ path: 'Plant' }])).toBeUndefined();
  });
});
