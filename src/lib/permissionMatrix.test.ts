import { describe, expect, it } from 'vitest';
import { groupPermissionScreens, loadPermissionMatrix, normalizeScreenAccess, permissionChecked, setAllPermissions, setPermissionAction, visiblePermissionActions } from './permissionMatrix';
import type { ScreenRow } from './rbac';
const screen = (key: string): ScreenRow => ({id:key, key, name:key, route:null, sort_order:0});
const dmr = screen('dmr_all'), approvals = screen('approvals');
const initial = {dmr_all:{view:true,create:false,edit:false,delete:false,approve:true}, approvals:{view:false,create:false,edit:false,delete:false,approve:false}};
describe('permission presentation matrix', () => {
  it('groups independent DMR screens once and keeps unknown screens', () => {
    const groups = groupPermissionScreens([dmr,dmr,screen('gate_entries'),screen('custom')]);
    expect(groups.map(g=>[g.key,g.screens.map(s=>s.key)])).toEqual([['dmr',['gate_entries','dmr_all']],['grn',[]],['other',['custom']]]);
  });
  it('lists the four DMR menu screens in the requested order, independently of saved access', () => {
    const keys = ['dmr_all','dmr_display','dmr_change','dmr_create','gate_entries'];
    const groups = groupPermissionScreens(keys.map(screen));
    expect(groups.find(g=>g.key==='dmr')?.entries.map(e=>e.key)).toEqual(['gate_entries','dmr_create','dmr_change','dmr_all']);
    expect(groups.flatMap(g=>g.entries.map(e=>e.key))).not.toContain('dmr_display');
  });
  it('lists four GRN screens without moving Create SES into GRN', () => {
    const keys = ['grn_list','grn_po_list','grn_material_documents','grn_create','ses_create'];
    const groups = groupPermissionScreens(keys.map(screen));
    expect(groups.find(g=>g.key==='grn')?.entries.map(e=>e.key)).toEqual(['grn_create','grn_material_documents','grn_po_list','grn_list']);
    expect(groups.find(g=>g.key==='ses')?.screens.map(s=>s.key)).toEqual(['ses_create']);
  });
  it('keeps missing menu entries unregistered and cannot fabricate saved permissions', () => {
    const group = groupPermissionScreens([screen('gate_entries')]).find(g=>g.key==='dmr');
    expect(group?.entries.map(e=>[e.key,e.screen?.id])).toEqual([['gate_entries','gate_entries'],['dmr_create',undefined],['dmr_change',undefined],['dmr_all',undefined]]);
    expect(group?.screens.map(s=>s.id)).toEqual(['gate_entries']);
    expect(Object.keys(loadPermissionMatrix(group?.screens ?? [],[],'r'))).toEqual(['gate_entries']);
  });
  it('Select all selects the four DMR screens and their relevant actions, not Display DMR', () => {
    const screens = ['gate_entries','dmr_create','dmr_change','dmr_all','dmr_display'].map(screen);
    const loaded = loadPermissionMatrix(screens,[],'r');
    const group = groupPermissionScreens(screens).find(g=>g.key==='dmr');
    const selected = setAllPermissions(loaded,group?.screens ?? [],true);
    expect(['gate_entries','dmr_create','dmr_change','dmr_all'].map(key=>selected[key].view)).toEqual([true,true,true,true]);
    expect(selected.dmr_create.create).toBe(true);
    expect(selected.dmr_change.edit).toBe(true);
    expect(selected.dmr_all.edit).toBe(true);
    expect(selected.dmr_display).toEqual(loaded.dmr_display);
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

describe('Access means supported screen operations when saved', () => {
  it.each([
    ['dmr_create',{view:true,create:true,edit:false,delete:false,approve:false}],
    ['dmr_change',{view:true,create:false,edit:true,delete:false,approve:false}],
    ['grn_create',{view:true,create:true,edit:false,delete:false,approve:false}],
    ['ses_create',{view:true,create:true,edit:false,delete:false,approve:false}],
    ['sap_settings',{view:true,create:true,edit:true,delete:true,approve:false}],
    ['approvals',{view:true,create:false,edit:false,delete:false,approve:true}],
  ] as const)('enables operations for checked %s without granting unrelated operations', (key,expected) => {
    const matrix = {[key]:{view:true,create:false,edit:false,delete:false,approve:false}};
    expect(normalizeScreenAccess(matrix,[screen(key)])[key]).toEqual(expected);
    expect(matrix[key]).toEqual({view:true,create:false,edit:false,delete:false,approve:false});
  });
  it('clears supported operations for unchecked Access even when old flags were true', () => {
    const matrix = {sap_settings:{view:false,create:true,edit:true,delete:true,approve:false}};
    expect(normalizeScreenAccess(matrix,[screen('sap_settings')]).sap_settings).toEqual({view:false,create:false,edit:false,delete:false,approve:false});
  });
  it('preserves legacy flags and record-detail grants instead of normalizing hidden screens', () => {
    const matrix = {dmr_all:{view:true,create:false,edit:false,delete:false,approve:true},dmr_display:{view:true,create:true,edit:false,delete:false,approve:false},dmr:{view:true,create:false,edit:true,delete:false,approve:true}};
    const normalized=normalizeScreenAccess(matrix,['dmr_all','dmr_display','dmr'].map(screen));
    expect(normalized.dmr_all.edit).toBe(true);
    expect(normalized.dmr_all.approve).toBe(true);
    expect(normalized.dmr_display).toEqual(matrix.dmr_display);
    expect(normalized.dmr).toEqual(matrix.dmr);
  });
  it('does not invent create/edit/delete operations for a read-only screen', () => {
    const matrix={dashboard:{view:true,create:false,edit:false,delete:false,approve:false}};
    expect(normalizeScreenAccess(matrix,[screen('dashboard')]).dashboard).toEqual(matrix.dashboard);
  });
});
