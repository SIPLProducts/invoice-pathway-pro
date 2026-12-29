import { describe, expect, it } from 'vitest';
import { permissionTargets, postingScreen, screenLinkActive, screenDefinitions, screenPermissionAllowed, screenNavigationAllowed, userManagementScreenKeys } from './screenAccess';
const access = (view:boolean, create=false, edit=false) => ({view,create,edit,delete:false,approve:false});
describe('independent screen access', () => {
  it('All DMR access grants read-only Display, but not Create or Change DMR', () => {
    const p = {dmr_all:access(true),dmr:access(true,true,true)};
    expect(screenPermissionAllowed(p,'dmr_all')).toBe(true);
    expect(screenPermissionAllowed(p,'dmr_display')).toBe(true);
    for (const key of ['dmr_create','dmr_change']) expect(screenPermissionAllowed(p,key)).toBe(false);
  });
  it('All DMR write actions never become Display write actions', () => {
    const p = {dmr_all:{...access(true,true,true),delete:true,approve:true}};
    for (const action of ['create','edit','delete','approve'] as const) expect(screenPermissionAllowed(p,'dmr_display',action)).toBe(false);
  });
  it('retains explicit Display access for existing detail viewers', () => {
    expect(screenPermissionAllowed({dmr_display:access(true)},'dmr_display')).toBe(true);
  });
  it('does not grant Display from Create alone, disabled All DMR or retired grants', () => {
    for (const p of [{dmr_create:access(true,true)}, {dmr_all:access(false,true,true)}, {dmr:access(true,true,true)}, {}]) {
      expect(screenPermissionAllowed(p,'dmr_display')).toBe(false);
    }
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
    expect(new Set(screenDefinitions.map(s=>s.key)).size).toBe(screenDefinitions.length);
  });
});

it('administration links select only their own tab', () => {
  expect(screenLinkActive('/admin/users','?tab=permissions','/admin/users?tab=permissions')).toBe(true);
  expect(screenLinkActive('/admin/users','?tab=permissions','/admin/users?tab=roles')).toBe(false);
});

describe('single User Management menu entry', () => {
  it.each(['user_management','role_management','screen_permissions','approval_hierarchies'])('is available with only %s access', key => {
    const permissions = {[key]:access(true)};
    const can = (screen: string) => screenPermissionAllowed(permissions,screen);
    expect(screenNavigationAllowed(can,'user_management',userManagementScreenKeys)).toBe(true);
    for (const other of userManagementScreenKeys.filter(k=>k!==key)) expect(can(other)).toBe(false);
  });
  it('is hidden when no administration section is permitted', () => {
    expect(screenNavigationAllowed(()=>false,'user_management',userManagementScreenKeys)).toBe(false);
  });
  it('is not granted by unrelated DMR or Approvals access', () => {
    const permissions = {dmr_all:access(true),approvals:{...access(true),approve:true}};
    expect(screenNavigationAllowed(key=>screenPermissionAllowed(permissions,key),'user_management',userManagementScreenKeys)).toBe(false);
  });
  it('does not treat an action without Access as permission to navigate', () => {
    const permissions = {role_management:access(false,true,true)};
    expect(screenNavigationAllowed(key=>screenPermissionAllowed(permissions,key),'user_management',userManagementScreenKeys)).toBe(false);
  });
  it('keeps ordinary menu entries scoped to their original screen', () => {
    const permissions = {dmr_all:access(true)};
    const can = (key:string) => screenPermissionAllowed(permissions,key);
    expect(screenNavigationAllowed(can,'dmr_all')).toBe(true);
    expect(screenNavigationAllowed(can,'dmr_create')).toBe(false);
  });
});
