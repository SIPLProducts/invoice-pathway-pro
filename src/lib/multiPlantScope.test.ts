import { describe, expect, it } from 'vitest';
import { allowsMultiplePlants, rowInScope, scopeKey, scopeRows, rolesForPlants, type UserScope } from './userScope';
import { scopeMaterialDocuments } from './materialDocuments';

const first = { id: 'p1', code: '2007', name: '2007' };
const second = { id: 'p2', code: '2008', name: '2008' };
const scope: UserScope = { userId: 'u', ready: true, plant: first, plants: [first, second], role: { id: 'admin', name: 'Admin', is_master: false } };
describe('Admin multi-plant workspace', () => {
  it.each(['Admin', 'Sharvi Admin'])('enables checkbox plants for %s', name => {
    expect(allowsMultiplePlants({ id: 'r', name, is_master: name === 'Sharvi Admin' })).toBe(true);
  });
  it.each(['Super Admin', 'Approver', 'Entry'])('keeps %s single-select', name => {
    expect(allowsMultiplePlants({ id: 'r', name, is_master: false })).toBe(false);
  });
  it('combines 2007 and 2008 but excludes 2009', () => {
    expect(scopeRows([{ Plant: '2007' }, { Plant: '2008' }, { Plant: '2009' }], undefined, scope)).toEqual([{ Plant: '2007' }, { Plant: '2008' }]);
  });
  it('unselect all never means all plants even with a legacy primary plant', () => {
    expect(scopeRows([{ Plant: '2007' }], undefined, { ...scope, plants: [] })).toEqual([]);
  });
  it('rejects mixed header/item plants even when both are selected', () => {
    expect(rowInScope({ Plant: '2007', _items: [{ Plant: '2008' }] }, scope)).toBe(false);
  });
  it('rejects mixed expanded PO lines', () => {
    expect(rowInScope({ _items: [{ Plant: '2007' }, { Plant: '2008' }] }, scope)).toBe(false);
  });
  it('allows second-plant approval identities without admitting a third plant', () => {
    expect(rowInScope({ plant_id: 'p2' }, scope)).toBe(true);
    expect(rowInScope({ plant_id: 'p3' }, scope)).toBe(false);
  });
  it('scopes material documents by Gate ID prefix across both selected plants', () => {
    expect(scopeMaterialDocuments([{ GateId: '2007260001' }, { GateId: '2008260002' }, { GateId: '2009260003' }], undefined, scope)).toEqual([{ GateId: '2007260001' }, { GateId: '2008260002' }]);
  });
  it('includes only roles applicable at every selected plant', () => {
    const roles = ['common', 'first', 'global'].map(id => ({ id, name: id, is_master: false }));
    expect(rolesForPlants(roles, [{ role_id: 'common', plant_id: 'p1' }, { role_id: 'common', plant_id: 'p2' }, { role_id: 'first', plant_id: 'p1' }, { role_id: 'global', plant_id: null }], ['p1', 'p2']).map(r => r.id)).toEqual(['common', 'global']);
  });
  it('changes read identity when any plant changes but not when reordered', () => {
    expect(scopeKey(scope)).not.toBe(scopeKey({ ...scope, plants: [first] }));
    expect(scopeKey(scope)).toBe(scopeKey({ ...scope, plants: [second, first] }));
  });
});