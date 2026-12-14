import { expect, it } from 'vitest';
import { dmrCreateApi, isRetiredSapApi } from './dmrCreateApi';
import type { SapApi } from './sapApisStore';
const api = (name: string, overrides: Partial<SapApi> = {}) => ({ name, method: 'POST', status: 'Active', endpoint: '/configured/GateHeader', requestItemFields: [{ key: 'Material', type: 'string', label: 'Material' }], ...overrides }) as SapApi;
it('chooses Create DMR and preserves its exact line schema despite competing update APIs', () => {
  const create = api('Create DMR ');
  expect(dmrCreateApi([api('Update DMR Based on Gate ID', { method: 'PATCH' }), create])).toBe(create);
  expect(dmrCreateApi([create])?.requestItemFields?.[0].key).toBe('Material');
});
it.each(['GET', 'PATCH', 'PUT', 'DELETE'] as const)('never uses %s for creation', method => {
  expect(dmrCreateApi([api('Create DMR', { method })])).toBeUndefined();
});
it('refuses inactive, missing method, missing endpoint and ambiguous settings', () => {
  for (const overrides of [{ status: 'Inactive' }, { method: undefined }, { endpoint: '' }] as Partial<SapApi>[]) expect(dmrCreateApi([api('Create DMR', overrides)])).toBeUndefined();
  expect(dmrCreateApi([api('Create DMR'), api('Create_DMR')])).toBeUndefined();
});
it.each(['Create Gate Service', 'Create_Gate_Service', 'Create Gate Entry', 'Create DMR Entry'])('accepts explicit alias %s', name => {
  expect(dmrCreateApi([api(name)])?.name).toBe(name);
});
it.each(['ZUI_Gate_Service', 'ZMRB_Inward_Inspection'])('permanently excludes %s', name => {
  expect(isRetiredSapApi(` ${name.toLowerCase()} `)).toBe(true);
  expect(dmrCreateApi([api(name)])).toBeUndefined();
});
it('never falls back to unrelated Gate or posting APIs', () => {
  expect(dmrCreateApi([api('Get DMR List', { method: 'GET' }), api('Update DMR Based on Gate ID'), api('Post Mat Doc Against DMR')])).toBeUndefined();
});
