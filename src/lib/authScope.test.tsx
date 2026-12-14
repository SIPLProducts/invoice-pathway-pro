import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { AuthProvider, useAuth } from './auth';
import { WorkspaceSelectors } from '@/components/WorkspaceSelectors';
import { getUserScope, setUserScope } from './userScope';
const fixtures = vi.hoisted(() => ({ memberships: [
  {plant_id:'p1', plants:{id:'p1',code:'2007',name:'First plant',status:'active',deleted_at:null}},
  {plant_id:'p2', plants:{id:'p2',code:'2008',name:'Second plant',status:'active',deleted_at:null}},
], assignments: [
  {plant_id:'p1',role_id:'r1',roles:{id:'r1',name:'Entry',status:'active',deleted_at:null,is_master:false}},
  {plant_id:'p1',role_id:'r2',roles:{id:'r2',name:'Review',status:'active',deleted_at:null,is_master:false}},
  {plant_id:'p2',role_id:'r3',roles:{id:'r3',name:'Admin',status:'active',deleted_at:null,is_master:true}},
] }));
vi.mock('@/integrations/supabase/client', () => ({ supabase: {
  auth: { onAuthStateChange: () => ({data:{sub:{subscription:{unsubscribe:vi.fn()}},subscription:{unsubscribe:vi.fn()}}}), getSession: async () => ({data:{session:{user:{id:'tester'}}}}), signOut:vi.fn() },
  from: (table: string) => {
    const data = table === 'profiles' ? {id:'tester',name:'Tester',status:'active'} : table === 'user_plants' ? fixtures.memberships : table === 'user_roles' ? fixtures.assignments : [
      {role_id:'r1',screens:{key:'dmr_all'},can_view:true,can_create:false,can_edit:true,can_delete:false,can_approve:false},
      {role_id:'r2',screens:{key:'approvals'},can_view:true,can_create:false,can_edit:false,can_delete:false,can_approve:true},
    ];
    const query = { select: () => query, eq: () => query, in: () => query, maybeSingle: () => Promise.resolve({data,error:null}), then: (resolve: (result: unknown) => unknown) => Promise.resolve({data,error:null}).then(resolve) };
    return query;
  },
} }));
function Harness() {
  const auth=useAuth();
  return <><p data-testid="plant">{auth.selectedPlant?.code}</p><p data-testid="roles">{auth.availableRoles.map(r=>r.id).join(',')}</p><p data-testid="access">{String(auth.can('dmr_all'))}/{String(auth.can('approvals'))}/{String(auth.isMaster)}</p>
    <button onClick={()=>auth.selectRole('r2')}>Review</button><button onClick={()=>auth.selectRole('forged')}>Forged</button><button onClick={()=>auth.selectPlant('p2')}>Second plant</button><button onClick={()=>auth.refresh()}>Refresh</button><button onClick={()=>auth.selectPlants(['p1','p2'])}>Both plants</button><button onClick={()=>auth.selectPlants([])}>Clear plants</button><button onClick={()=>auth.selectPlants(['forged'])}>Forged plant</button></>;
}
afterEach(()=>setUserScope(null));
describe('Selected-role authentication scope',()=>{
  it('supports navbar select all and individual unchecking for Sharvi Admin',async()=>{
    const original=[...fixtures.assignments];
    const admin={...original[2],roles:{...original[2].roles,name:'Sharvi Admin'}};
    fixtures.assignments=[{...admin,plant_id:'p1'},admin];
    try {
      render(<AuthProvider><WorkspaceSelectors beforeChange={async()=>true}/></AuthProvider>);
      const trigger=await screen.findByRole('button',{name:'Workspace Plant'});
      fireEvent.click(trigger);
      fireEvent.click(screen.getByRole('button',{name:'Select all'}));
      await waitFor(()=>expect(getUserScope()?.plants).toHaveLength(2));
      fireEvent.click(screen.getByRole('checkbox',{name:'2007 · First plant — Workspace Plant'}));
      await waitFor(()=>expect(getUserScope()?.plants?.map(p=>p.code)).toEqual(['2008']));
      fireEvent.click(screen.getByRole('button',{name:'Unselect all'}));
      await waitFor(()=>expect(getUserScope()?.plants).toEqual([]));
      fireEvent.click(screen.getByRole('button',{name:'Select all'}));
      await waitFor(()=>expect(getUserScope()?.plants).toHaveLength(2));
    } finally { fixtures.assignments=original; }
  });
  it('rejects multi-selection for ordinary roles',async()=>{
    render(<AuthProvider><Harness/></AuthProvider>);
    await waitFor(()=>expect(screen.getByTestId('plant')).toHaveTextContent('2007'));
    fireEvent.click(screen.getByText('Both plants'));
    expect(getUserScope()?.plants?.map(p=>p.code)).toEqual(['2007']);
  });
  it('allows assigned Admin plants and clears without granting unrestricted access',async()=>{
    const original=[...fixtures.assignments];
    fixtures.assignments=[...original, {...original[2],plant_id:'p1'}];
    try {
      render(<AuthProvider><Harness/></AuthProvider>);
      await waitFor(()=>expect(screen.getByTestId('plant')).toHaveTextContent('2007'));
      fireEvent.click(screen.getByText('Second plant'));
      await waitFor(()=>expect(getUserScope()?.role?.name).toBe('Admin'));
      fireEvent.click(screen.getByText('Both plants'));
      await waitFor(()=>expect(getUserScope()?.plants?.map(p=>p.code)).toEqual(['2007','2008']));
      fireEvent.click(screen.getByText('Forged plant'));
      expect(getUserScope()?.plants).toHaveLength(2);
      fireEvent.click(screen.getByText('Clear plants'));
      await waitFor(()=>expect(getUserScope()?.plants).toEqual([]));
      expect(getUserScope()?.role?.name).toBe('Admin');
    } finally { fixtures.assignments=original; }
  });
  it('does not union another assigned role’s screen permissions',async()=>{
    render(<AuthProvider><Harness/></AuthProvider>);
    await waitFor(()=>expect(screen.getByTestId('access')).toHaveTextContent('true/false/false'));
    expect(screen.getByTestId('roles')).toHaveTextContent('r1,r2');
    fireEvent.click(screen.getByText('Review'));
    await waitFor(()=>expect(screen.getByTestId('access')).toHaveTextContent('false/true/false'));
    expect(getUserScope()?.role?.id).toBe('r2');
    fireEvent.click(screen.getByText('Forged'));
    expect(getUserScope()?.role?.id).toBe('r2');
  });
  it('changing plant uses only that plant’s role and preserves assigned master behaviour',async()=>{
    render(<AuthProvider><Harness/></AuthProvider>);
    await waitFor(()=>expect(screen.getByTestId('plant')).toHaveTextContent('2007'));
    fireEvent.click(screen.getByText('Second plant'));
    await waitFor(()=>expect(screen.getByTestId('access')).toHaveTextContent('true/true/true'));
    expect(screen.getByTestId('roles')).toHaveTextContent('r3');
    expect(getUserScope()?.plant?.code).toBe('2008');
  });
  it('revalidates removed assignments on refresh without retaining old access',async()=>{
    const original=[...fixtures.memberships];
    render(<AuthProvider><Harness/></AuthProvider>);
    await waitFor(()=>expect(screen.getByTestId('plant')).toHaveTextContent('2007'));
    fixtures.memberships=fixtures.memberships.filter(p=>p.plant_id==='p2');
    await act(async()=>fireEvent.click(screen.getByText('Refresh')));
    await waitFor(()=>expect(screen.getByTestId('plant')).toHaveTextContent('2008'));
    expect(getUserScope()?.role?.id).toBe('r3');
    fixtures.memberships=original;
  });
});
