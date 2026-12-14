import { describe, expect, it } from 'vitest';
import { collectPlantRoles, retainPlantRoles, retainSelectedRoles, selectedPlantRolePairs } from './userPlantRoles';

describe('Multiple roles per plant', () => {
  it('removes deselected plants and does not invent assignments for newly selected plants', () => {
    expect(retainPlantRoles(['2007', '2005'], { '2007': ['Approver'], '2008': ['Create DMR'] })).toEqual({ '2007': ['Approver'] });
    expect(retainPlantRoles([], { '2007': ['Approver'] })).toEqual({});
  });
  it('removes deselected roles from every plant without adding roles', () => {
    expect(retainSelectedRoles(['Create DMR', 'New role'], { '2007': ['Approver'], '2008': ['Create DMR', 'Approver'] })).toEqual({ '2007': [], '2008': ['Create DMR'] });
    expect(retainSelectedRoles([], { '2007': ['Approver'] })).toEqual({ '2007': [] });
  });
  it('preserves Create DMR and Approver together when opening and saving plant 2007', () => {
    const pairs = [{ plant_id: '2007', role_id: 'Create DMR' }, { plant_id: '2007', role_id: 'Approver' }];
    const grouped = collectPlantRoles(pairs);
    expect(grouped['2007']).toEqual(['Create DMR', 'Approver']);
    expect(selectedPlantRolePairs(['2007'], ['Create DMR', 'Approver'], grouped)).toEqual(pairs);
  });
  it('keeps each plant independent and excludes removed roles and plants', () => {
    const grouped = { '2007': ['Create DMR', 'Approver'], '2008': ['Approver'] };
    expect(selectedPlantRolePairs(['2007'], ['Create DMR'], grouped)).toEqual([{ plant_id: '2007', role_id: 'Create DMR' }]);
    expect(grouped['2008']).toEqual(['Approver']);
  });
  it('sends each plant-role combination once', () => {
    expect(selectedPlantRolePairs(['2007', '2007'], ['Approver'], { '2007': ['Approver', 'Approver'] })).toEqual([{ plant_id: '2007', role_id: 'Approver' }]);
  });
});