import { describe, expect, it } from 'vitest';
import { groupPermissionScreens, loadPermissionMatrix, permissionChecked, setAllPermissions, setPermissionAction, visiblePermissionActions } from './permissionMatrix';
import type { ScreenRow } from './rbac';
const screen = (key: string): ScreenRow => ({id:key, key, name:key, route:null, sort_order:0});
const dmr = screen('dmr_all'), approvals = screen('approvals');
const initial = {dmr_all:{view:true,create:false,edit:false,delete:false,approve:true}, approvals:{view:false,create:false,edit:false,delete:false,approve:false}};
describe('permission presentation matrix', () => {
  it('groups independent DMR screens once and keeps unknown screens', () => {
    const groups = groupPermissionScreens([dmr,dmr,screen('gate_entries'),screen('custom')]);
    expect(groups.map(g=>[g.key,g.screens.map(s=>s.key)])).toEqual([['dmr',['gate_entries','dmr_all']],['other',['custom']]]);
  });
  it('only exposes approval editing for Approvals', () => {
    expect(visiblePermissionActions(dmr)).toEqual(['view','edit']);
    expect(visiblePermissionActions(approvals)).toContain('approve');
    expect(setPermissionAction(initial,[dmr],'approve',false).dmr_all.approve).toBe(true);
  });
  it('keeps hidden legacy approval grants during All and View changes', () => {
    expect(setAllPermissions(initial,[dmr],false).dmr_all).toEqual({view:false,create:false,edit:false,delete:false,approve:true});
    expect(setPermissionAction(initial,[dmr],'view',false).dmr_all.approve).toBe(true);
  });
  it('enables View with an action', () => {
    expect(setPermissionAction(initial,[approvals],'approve',true).approvals).toEqual({view:true,create:false,edit:false,delete:false,approve:true});
  });
  it('clears visible approval permission when View is removed', () => {
    const all = setAllPermissions(initial,[approvals],true);
    expect(setPermissionAction(all,[approvals],'view',false).approvals).toEqual({view:false,create:false,edit:false,delete:false,approve:false});
  });
  it('bulk All includes approval only for Approvals and never mutates input', () => {
    expect(setAllPermissions(initial,[dmr,approvals],true).approvals.approve).toBe(true);
    expect(initial.approvals.approve).toBe(false);
  });
  it('distinguishes checked, mixed and unchecked groups', () => {
    expect(permissionChecked([true,true])).toBe(true);
    expect(permissionChecked([true,false])).toBe('indeterminate');
    expect(permissionChecked([false,false])).toBe(false);
    expect(permissionChecked([])).toBe(false);
  });
  it('loads only the selected role and retains all saved flags', () => {
    const row = {id:'p',role_id:'r',screen_id:'dmr_all',can_view:true,can_create:false,can_edit:true,can_delete:false,can_approve:true};
    expect(loadPermissionMatrix([dmr],[row],'r').dmr_all).toEqual({view:true,create:false,edit:true,delete:false,approve:true});
    expect(loadPermissionMatrix([dmr],[row],'other').dmr_all.view).toBe(false);
  });
});
