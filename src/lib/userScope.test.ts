import { afterEach, describe, expect, it } from 'vitest';
import { getUserScope, plantProperty, rolesForPlant, rowInScope, scopeHasPlant, scopeRows, setUserScope, workspacePlantLabel, type UserScope } from './userScope';
import type { SapApi } from './sapApisStore';
const scope: UserScope = { userId: 'u', ready: true, plant: { id: 'p1', code: '2007', name: 'Plant 2007' }, role: { id: 'r1', name: 'Approver', is_master: false } };
afterEach(() => setUserScope(null));
describe('Workspace plant and role rules', () => {
  it.each([undefined, null, '', '   '])('rejects missing plant identity %s without crashing', value => {
    expect(scopeHasPlant(scope, value, 'id')).toBe(false);
  });
  it('keeps exact assigned-plant checks for valid identities', () => {
    expect(scopeHasPlant(scope, ' p1 ', 'id')).toBe(true);
    expect(scopeHasPlant(scope, 'p2', 'id')).toBe(false);
    expect(scopeHasPlant(scope, '2007')).toBe(true);
    expect(scopeHasPlant(scope, '2008')).toBe(false);
  });
  it('denies membership when the session scope is absent or not ready', () => {
    expect(scopeHasPlant(null, 'p1', 'id')).toBe(false);
    expect(scopeHasPlant({ ...scope, ready: false }, 'p1', 'id')).toBe(false);
    expect(scopeHasPlant({ ...scope, role: null }, 'p1', 'id')).toBe(false);
  });
  it('deduplicates matching plant code and name including surrounding spaces', () => {
    expect(workspacePlantLabel({ code: '2007', name: '2007' })).toBe('2007');
    expect(workspacePlantLabel({ code: ' 2007 ', name: ' 2007 ' })).toBe('2007');
  });
  it('shows only the plant code when the name is blank', () => {
    expect(workspacePlantLabel({ code: '2007', name: '   ' })).toBe('2007');
  });
  it('retains distinct plant names without changing source values', () => {
    const plant = { code: '2007', name: ' Hyderabad ' };
    expect(workspacePlantLabel(plant)).toBe('2007 · Hyderabad');
    expect(plant.name).toBe(' Hyderabad ');
  });
  it('offers only roles assigned at selected plant and applicable global roles', () => {
    const roles = ['r1','r2','global','other'].map(id => ({ id, name: id, is_master: false }));
    expect(rolesForPlant(roles, [{role_id:'r1',plant_id:'p1'},{role_id:'r2',plant_id:'p2'},{role_id:'global',plant_id:null}], 'p1').map(r => r.id)).toEqual(['r1','global']);
  });
  it('switching plant excludes the previous plant role', () => {
    expect(rolesForPlant([scope.role, {id:'r2',name:'Account',is_master:false}].filter((r): r is NonNullable<typeof r> => !!r), [{role_id:'r1',plant_id:'p1'},{role_id:'r2',plant_id:'p2'}], 'p2').map(r=>r.id)).toEqual(['r2']);
  });
  it('shows only selected plant records across a multi-page combined collection', () => {
    const rows = [{GateId:'a',Plant:'2007'},{GateId:'b',Plant:'2008'},{GateId:'c',Plant:'2007'}];
    expect(scopeRows(rows, undefined, scope).map(r=>r.GateId)).toEqual(['a','c']);
  });
  it('uses registered plant id for approvals without guessing SAP codes', () => {
    expect(rowInScope({plant_id:'p1'},scope)).toBe(true);
    expect(rowInScope({plant_id:'p2'},scope)).toBe(false);
  });
  it('uses an exact configured plant property and deduplicates request/response definitions', () => {
    const field = { key:'SiteKey', label:'Plant' };
    const api = {requestHeaderFields:[field],responseHeaderFields:[field]} as SapApi;
    expect(plantProperty(api)).toBe('SiteKey');
    expect(scopeRows([{SiteKey:'2007'},{SiteKey:'2008'}],api,scope)).toEqual([{SiteKey:'2007'}]);
  });
  it('does not guess ambiguous normalized plant keys', () => {
    expect(rowInScope({PLANT:'2007',Pl_ant:'2008'},scope)).toBe(false);
  });
  it('excludes records whose plant cannot be verified, including sample records', () => {
    expect(scopeRows([{GateId:'unknown',project:'A'}],undefined,scope)).toEqual([]);
  });
  it('accepts expanded records only when all explicit item plants match', () => {
    expect(rowInScope({_Item:[{Plant:'2007'},{Plant:'2007'}]},scope)).toBe(true);
    expect(rowInScope({_Item:[{Plant:'2007'},{Plant:'2008'}]},scope)).toBe(false);
    expect(rowInScope({Plant:'2007',_Item:[{Plant:'2008'}]},scope)).toBe(false);
  });
  it('fails closed when assignments are absent or still loading', () => {
    expect(scopeRows([{Plant:'2007'}],undefined,{...scope,plant:null})).toEqual([]);
    expect(scopeRows([{Plant:'2007'}],undefined,{...scope,role:null})).toEqual([]);
    expect(scopeRows([{Plant:'2007'}],undefined,{...scope,ready:false})).toEqual([]);
  });
  it('keeps returned SAP objects unchanged', () => {
    const row={Plant:'2007',_Item:[{ItemNo:'0030'}]};
    expect(scopeRows([row],undefined,scope)[0]).toBe(row);
    expect(row._Item[0].ItemNo).toBe('0030');
  });
  it('clears the active scope on sign-out', () => { setUserScope(scope); expect(getUserScope()?.plant?.code).toBe('2007'); setUserScope(null); expect(getUserScope()).toBeNull(); });
});
