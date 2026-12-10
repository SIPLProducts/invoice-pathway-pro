import { describe, expect, it } from 'vitest';
import { permissionTargets, postingScreen, screenLinkActive, screenDefinitions, screenPermissionAllowed } from './screenAccess';
const access = (view:boolean, create=false, edit=false) => ({view,create,edit,delete:false,approve:false});
describe('independent screen access', () => {
  it('All DMR access does not grant Create, Change or Display DMR', () => {
    const p = {dmr_all:access(true),dmr:access(true,true,true)};
    expect(screenPermissionAllowed(p,'dmr_all')).toBe(true);
    for (const key of ['dmr_create','dmr_change','dmr_display']) expect(screenPermissionAllowed(p,key)).toBe(false);
  });
  it('Create GRN does not grant Create SES or the material-document list', () => {
    const p = {grn_create:access(true,true),grn:access(true,true)};
    expect(screenPermissionAllowed(p,'grn_create','create')).toBe(true);
    expect(screenPermissionAllowed(p,'ses_create')).toBe(false);
    expect(screenPermissionAllowed(p,'grn_material_documents')).toBe(false);
  });
  it('API Settings does not grant Sync Monitor', () => {
    expect(screenPermissionAllowed({sap_settings:access(true,true,true),sap_module:access(true)},'sap_monitor')).toBe(false);
  });
  it('Roles does not grant Screen Permissions or Approval Hierarchies', () => {
    const p = {role_management:access(true,true,true)};
    expect(screenPermissionAllowed(p,'role_management')).toBe(true);
    expect(screenPermissionAllowed(p,'screen_permissions')).toBe(false);
    expect(screenPermissionAllowed(p,'approval_hierarchies')).toBe(false);
  });
  it('a stored action is unusable when that screen Access is disabled', () => {
    expect(screenPermissionAllowed({dmr_create:access(false,true)},'dmr_create','create')).toBe(false);
  });
  it('shared workflow permissions derive only from enabled leaf grants', () => {
    expect(screenPermissionAllowed({dmr:access(true,true,true)},'dmr','edit')).toBe(false);
    expect(screenPermissionAllowed({dmr_change:access(true,false,true)},'dmr','edit')).toBe(true);
    expect(permissionTargets('grn','create')).toEqual(['grn_create','ses_create']);
  });
  it('maps posting permission to its own target', () => {
    expect(postingScreen('GRN')).toBe('grn_create');
    expect(postingScreen('SES')).toBe('ses_create');
  });
  it('retains original Create and Change DMR entry requirements for migration', () => {
    expect(screenDefinitions.find(s=>s.key==='dmr_create')?.entryAction).toBe('create');
    expect(screenDefinitions.find(s=>s.key==='dmr_change')?.entryAction).toBe('edit');
    expect(new Set(screenDefinitions.map(s=>s.key)).size).toBe(22);
  });
});

it('administration links select only their own tab', () => {
  expect(screenLinkActive('/admin/users','?tab=permissions','/admin/users?tab=permissions')).toBe(true);
  expect(screenLinkActive('/admin/users','?tab=permissions','/admin/users?tab=roles')).toBe(false);
});
