import { describe, expect, it } from 'vitest';
import { adminPlantOptions, mergeRegisteredPlants, resolveDmrApprovalPlant } from './dmrPlants';
import type { PlantRow } from './rbac';

const plant = (id: string, code: string, status = 'active', deleted_at: string | null = null): PlantRow => ({ id, code, name: code, status, deleted_at });
describe('shared user-popup and hierarchy plants', () => {
  it('includes every later registered plant in both screens even without SAP receipts', () => {
    const plants = ['2019', '2020', '2022'].map(code => plant(`id-${code}`, code));
    const userChoices = adminPlantOptions(['2007'], plants, ['id-2019']).filter(p => !p.disabled);
    const hierarchyChoices = adminPlantOptions(['2007'], plants).filter(p => !p.disabled);
    expect(hierarchyChoices).toEqual(userChoices);
    expect(hierarchyChoices.map(p => p.code)).toEqual(['2019', '2020', '2022']);
  });
  it('offers registered new plants before they have SAP receipts, including leading zeros', () => {
    expect(adminPlantOptions(['2007'], [plant('one', '2007'), plant('new', '0056')]).find(p => p.id === 'new'))
      .toMatchObject({ code: '0056', disabled: false, historical: false });
  });
  it('keeps identical selectable choices regardless of retained screen assignments', () => {
    const plants = [plant('one', '2007'), plant('new', '0056'), plant('old', '2008', 'inactive')];
    const selectable = (ids: string[]) => adminPlantOptions([], plants, ids).filter(p => !p.disabled).map(p => p.value);
    expect(selectable(['old'])).toEqual(selectable([]));
    expect(selectable([])).toEqual(['new', 'one']);
  });
  it('merges fresh registration without duplicating an existing ID or trusting stale status', () => {
    const plants = mergeRegisteredPlants([plant('one', '2007')], [plant('one', '2007', 'inactive'), plant('new', '0056')]);
    expect(plants).toHaveLength(2);
    expect(adminPlantOptions(['2007'], plants).find(p => p.id === 'one')?.disabled).toBe(true);
  });
  it('keeps inactive, deleted, unregistered and ambiguous choices unavailable', () => {
    const plants = [plant('off', '2008', 'inactive'), plant('deleted', '2009', 'active', 'date'), plant('a', '2010'), plant('b', '2010')];
    expect(adminPlantOptions(['2008', '2009', '2010', '9999'], plants).every(p => p.disabled)).toBe(true);
  });
  it('retains disabled historical choices without enabling new assignments', () => {
    expect(adminPlantOptions([], [plant('old', '2008', 'inactive')], ['old'])[0]).toMatchObject({ disabled: true, historical: true });
  });
  it('does not invent receipt-to-plant mapping when an active plant is configured in admin', () => {
    expect(() => resolveDmrApprovalPlant([], 'receipt', 'gate_id', 'plant', [plant('new', '0056')])).toThrow('unambiguous');
  });
});