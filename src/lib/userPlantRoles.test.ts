import { describe, expect, it } from 'vitest';
import { collectPlantRoles, selectedPlantRolePairs } from './userPlantRoles';

describe('Multiple roles per plant', () => {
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