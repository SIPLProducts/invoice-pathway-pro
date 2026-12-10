import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { PermissionsTab } from '@/pages/admin/PermissionsTab';
import type { RoleRow, ScreenRow } from '@/lib/rbac';
const mocks = vi.hoisted(() => ({editable:true, upsert:vi.fn(), refresh:vi.fn()}));
Element.prototype.scrollIntoView = function(){};
vi.mock('@/lib/auth', () => ({useAuth: () => ({can:()=>mocks.editable,refresh:mocks.refresh})}));
vi.mock('@/integrations/supabase/client', () => ({supabase:{from:()=>({upsert:mocks.upsert})}}));
const roles: RoleRow[] = [{id:'r',name:'Test role',description:null,status:'active',is_system:false,is_master:false,deleted_at:null}];
const screens: ScreenRow[] = ['dmr_all','dmr_create','approvals'].map(key=>({id:key,key,name:key,route:null,sort_order:0}));
const permissions = screens.map(s=>({id:s.id,role_id:'r',screen_id:s.id,can_view:s.key!=='dmr_create',can_create:false,can_edit:false,can_delete:false,can_approve:s.key==='dmr_all'}));
const openModule = (name: string) => fireEvent.click(screen.getByRole('button', {name: `Expand ${name}`}));
beforeEach(()=>{mocks.editable=true;mocks.upsert.mockResolvedValue({error:null});});
afterEach(()=>{cleanup();vi.clearAllMocks();});
it('saving already-checked Access enables supported actions without removing legacy approval flags',async()=>{
 const reload=vi.fn();
 render(<PermissionsTab roles={roles} screens={screens} permissions={permissions} loading={false} reload={reload}/>);
 await waitFor(()=>expect(screen.getByRole('button',{name:'Save permissions'})).toBeEnabled());
 fireEvent.click(screen.getByRole('button',{name:'Save permissions'}));
 await waitFor(()=>expect(mocks.upsert).toHaveBeenCalledWith([
  {role_id:'r',screen_id:'dmr_all',can_view:true,can_create:false,can_edit:true,can_delete:false,can_approve:true},
  {role_id:'r',screen_id:'dmr_create',can_view:false,can_create:false,can_edit:false,can_delete:false,can_approve:false},
  {role_id:'r',screen_id:'approvals',can_view:true,can_create:false,can_edit:false,can_delete:false,can_approve:true},
 ],{onConflict:'role_id,screen_id'}));
 expect(reload).toHaveBeenCalledOnce();
 expect(mocks.refresh).toHaveBeenCalledOnce();
});
it('read-only roles cannot modify or save grants',async()=>{
 mocks.editable=false;
 render(<PermissionsTab roles={roles} screens={screens} permissions={permissions} loading={false} reload={()=>{}}/>);
 openModule('DMR Module');
 await waitFor(()=>expect(screen.getByRole('checkbox',{name:'All DMR Access'})).toBeChecked());
 for(const box of screen.getAllByRole('checkbox')) expect(box).toBeDisabled();
 expect(mocks.upsert).not.toHaveBeenCalled();
});

it('saves All DMR access without granting Create DMR',async()=>{
 render(<PermissionsTab roles={roles} screens={screens} permissions={permissions} loading={false} reload={()=>{}}/>);
 openModule('DMR Module');
 await waitFor(()=>expect(screen.getByRole('checkbox',{name:'All DMR Access'})).toBeChecked());
 fireEvent.click(screen.getByRole('checkbox',{name:'All DMR Access'}));
 fireEvent.click(screen.getByRole('checkbox',{name:'All DMR Access'}));
 expect(screen.getByRole('checkbox',{name:'Create DMR Access'})).not.toBeChecked();
 fireEvent.click(screen.getByRole('button',{name:'Save permissions'}));
 await waitFor(()=>expect(mocks.upsert).toHaveBeenCalled());
 expect(mocks.upsert.mock.calls[0][0].find((row:{screen_id:string})=>row.screen_id==='dmr_create').can_view).toBe(false);
});

it('keeps unavailable screen controls disabled and saves only real screen IDs',async()=>{
 const registered = screens.filter(s=>s.key!=='dmr_create');
 render(<PermissionsTab roles={roles} screens={registered} permissions={permissions} loading={false} reload={()=>{}}/>);
 openModule('DMR Module');
 await waitFor(()=>expect(screen.getByRole('checkbox',{name:'All DMR Access'})).toBeEnabled());
 expect(screen.getByRole('checkbox',{name:'Create DMR Access'})).toBeDisabled();
 expect(screen.getByRole('checkbox',{name:'DMR Module all permissions'})).toBeDisabled();
 fireEvent.click(screen.getByRole('button',{name:'Save permissions'}));
 await waitFor(()=>expect(mocks.upsert).toHaveBeenCalled());
 expect(mocks.upsert.mock.calls[0][0].map((row:{screen_id:string})=>row.screen_id)).toEqual(['dmr_all','approvals']);
});

it('module Select all grants DMR access/actions without granting GRN or changing Display DMR',async()=>{
 const registered: ScreenRow[] = ['gate_entries','dmr_create','dmr_change','dmr_all','dmr_display','grn_create','grn_material_documents','grn_po_list','grn_list'].map(key=>({id:key,key,name:key,route:null,sort_order:0}));
 render(<PermissionsTab roles={roles} screens={registered} permissions={[]} loading={false} reload={()=>{}}/>);
 openModule('DMR Module');
 openModule('GRN Module');
 const dmr = within(screen.getByRole('region',{name:'DMR Module'}));
 await waitFor(()=>expect(dmr.getByRole('checkbox',{name:'DMR Module all permissions'})).toBeEnabled());
 fireEvent.click(dmr.getByRole('checkbox',{name:'DMR Module all permissions'}));
 for(const name of ['OCR Capture Access','Create DMR Access','Change DMR Access','All DMR Access']) expect(dmr.getByRole('checkbox',{name})).toBeChecked();
 expect(screen.getByRole('checkbox',{name:'Create GRN Access'})).not.toBeChecked();
 fireEvent.click(screen.getByRole('button',{name:'Save permissions'}));
 await waitFor(()=>expect(mocks.upsert).toHaveBeenCalled());
 expect(mocks.upsert.mock.calls[0][0].find((row:{screen_id:string})=>row.screen_id==='dmr_display').can_view).toBe(false);
 expect(mocks.upsert.mock.calls[0][0].find((row:{screen_id:string})=>row.screen_id==='dmr_create').can_create).toBe(true);
 expect(mocks.upsert.mock.calls[0][0].find((row:{screen_id:string})=>row.screen_id==='dmr_change').can_edit).toBe(true);
});

it('checking Create DMR Access grants its create operation on save',async()=>{
 render(<PermissionsTab roles={roles} screens={screens} permissions={permissions} loading={false} reload={()=>{}}/>);
 openModule('DMR Module');
 await waitFor(()=>expect(screen.getByRole('checkbox',{name:'Create DMR Access'})).toBeEnabled());
 fireEvent.click(screen.getByRole('checkbox',{name:'Create DMR Access'}));
 fireEvent.click(screen.getByRole('button',{name:'Save permissions'}));
 await waitFor(()=>expect(mocks.upsert).toHaveBeenCalled());
 expect(mocks.upsert.mock.calls[0][0].find((row:{screen_id:string})=>row.screen_id==='dmr_create')).toMatchObject({can_view:true,can_create:true,can_edit:false,can_delete:false});
});

it('clearing Approvals Access removes its approval operation on save',async()=>{
 render(<PermissionsTab roles={roles} screens={screens} permissions={permissions} loading={false} reload={()=>{}}/>);
 openModule('Approvals');
 await waitFor(()=>expect(screen.getByRole('checkbox',{name:'Approvals Access'})).toBeChecked());
 fireEvent.click(screen.getByRole('checkbox',{name:'Approvals Access'}));
 fireEvent.click(screen.getByRole('button',{name:'Save permissions'}));
 await waitFor(()=>expect(mocks.upsert).toHaveBeenCalled());
 expect(mocks.upsert.mock.calls[0][0].find((row:{screen_id:string})=>row.screen_id==='approvals')).toMatchObject({can_view:false,can_approve:false});
});

it('module Select all uses Access even when saved action flags are false',async()=>{
 const registered:ScreenRow[]=['gate_entries','dmr_create','dmr_change','dmr_all'].map(key=>({id:key,key,name:key,route:null,sort_order:0}));
 const viewOnly=registered.map(s=>({id:s.id,role_id:'r',screen_id:s.id,can_view:true,can_create:false,can_edit:false,can_delete:false,can_approve:false}));
 render(<PermissionsTab roles={roles} screens={registered} permissions={viewOnly} loading={false} reload={()=>{}}/>);
 openModule('DMR Module');
 await waitFor(()=>expect(screen.getByRole('checkbox',{name:'DMR Module all permissions'})).toBeChecked());
 fireEvent.click(screen.getByRole('checkbox',{name:'DMR Module all permissions'}));
 for(const name of ['OCR Capture','Create DMR','Change DMR','All DMR']) expect(screen.getByRole('checkbox',{name:name+' Access'})).not.toBeChecked();
});

it('module cards start closed and close again when another role is chosen',async()=>{
 const twoRoles: RoleRow[] = [...roles, {id:'r2',name:'Second role',description:null,status:'active',is_system:false,is_master:false,deleted_at:null}];
 render(<PermissionsTab roles={twoRoles} screens={screens} permissions={permissions} loading={false} reload={()=>{}}/>);
 await waitFor(()=>expect(screen.getByRole('button',{name:'Expand DMR Module'})).toBeEnabled());
 expect(screen.queryByRole('checkbox',{name:'All DMR Access'})).toBeNull();
 for(const name of ['DMR Module','Approvals']) expect(screen.getByRole('button',{name:`Expand ${name}`})).toHaveAttribute('aria-expanded','false');
 fireEvent.click(screen.getByRole('button',{name:'Expand DMR Module'}));
 expect(await screen.findByRole('checkbox',{name:'All DMR Access'})).toBeChecked();
 fireEvent.click(screen.getByRole('combobox'));
 fireEvent.click(await screen.findByRole('option',{name:'Second role'}));
 await waitFor(()=>expect(screen.getByRole('button',{name:'Expand DMR Module'})).toHaveAttribute('aria-expanded','false'));
 expect(screen.queryByRole('checkbox',{name:'All DMR Access'})).toBeNull();
});
