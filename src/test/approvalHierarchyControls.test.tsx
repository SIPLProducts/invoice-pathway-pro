import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { ApprovalHierarchyTab } from '@/pages/admin/ApprovalHierarchyTab';
import type { PlantRow, RoleRow } from '@/lib/rbac';

const { confirm, save, rpc, hierarchyRead, access } = vi.hoisted(() => ({ confirm: vi.fn(), save: vi.fn(), rpc: vi.fn(), hierarchyRead: vi.fn(), access: { allowed: true } }));
vi.mock('@/lib/auth', () => ({ useAuth: () => ({ can: () => access.allowed }) }));
vi.mock('@/lib/alerts', () => ({ confirmAction: confirm }));
vi.mock('@/lib/approvalPostingConfig', async importOriginal => ({ ...await importOriginal<typeof import('@/lib/approvalPostingConfig')>(), loadApprovalPostingConfigs: async () => [{ posting_kind: 'GRN', posting_mode: 'Automatic' }, { posting_kind: 'SES', posting_mode: 'Manual' }], saveApprovalPostingConfigs: save }));
vi.mock('@/hooks/useDmrPlants', () => ({ useDmrPlants: () => ({ loading: false, sourceError: null, data: { codes: ['2007'], plants: [{ id: '2007', code: '2007', name: '2007', status: 'active', deleted_at: null }] } }) }));
vi.mock('@/components/DmrPlantSourceStatus', () => ({ DmrPlantSourceStatus: () => null }));
vi.mock('@/lib/approvalPeople', async importOriginal => ({ ...await importOriginal<typeof import('@/lib/approvalPeople')>(), loadPlantApprovalPeople: async () => [{ role_id: 'approver', people: [{ user_id: 'user56', name: 'Sunil Kumar', sap_user_id: '0056' }] }] }));
vi.mock('@/components/ui/select', () => ({
  Select: ({ children, value, onValueChange, disabled }: any) => <div><select aria-label="Test selection" value={value} onChange={e => onValueChange(e.target.value)} disabled={disabled}><option value="" /><option value="approver:user56">0056 Sunil Kumar</option><option value="2007">2007</option><option value="DMR">DMR</option><option value="DSR">DSR</option><option value="Manual">Manual</option><option value="Automatic">Automatic</option><option value="GRN">GRN</option><option value="SES">SES</option></select>{children}</div>,
  SelectTrigger: ({ children }: any) => <span>{children}</span>, SelectContent: () => null, SelectItem: () => null, SelectValue: () => null,
}));
vi.mock('@/integrations/supabase/client', () => ({ supabase: {
  rpc,
  from: () => ({ select: () => ({ then: (callback: any) => Promise.resolve(callback({ data: [{ plant_id: '2007' }], error: null })), eq: () => ({ eq: () => ({ maybeSingle: hierarchyRead }) }) }) }),
} }));

beforeEach(() => { access.allowed=true; hierarchyRead.mockResolvedValue({ data: { role_ids: ['approver'], approver_user_ids: ['user56'] }, error: null }); confirm.mockResolvedValue(false); save.mockResolvedValue(undefined); rpc.mockResolvedValue({ error: null }); });
afterEach(() => { cleanup(); vi.clearAllMocks(); });
async function openHierarchy(type = 'DMR') {
  render(<ApprovalHierarchyTab plants={[{ id: '2007', code: '2007', name: '2007', status: 'active', deleted_at: null } as PlantRow]} roles={[{ id: 'approver', name: 'Approver', status: 'active' } as RoleRow]} />);
  fireEvent.change(screen.getAllByLabelText('Test selection')[0], { target: { value: '2007' } });
  if (type !== 'DMR') fireEvent.change(screen.getAllByLabelText('Test selection')[1], { target: { value: type } });
  await waitFor(() => expect(screen.getByRole('button', { name: 'Save hierarchy' })).toBeEnabled());
}
it('cancelled level deletion preserves the saved role; confirmed deletion applies only on save', async () => {
  await openHierarchy();
  fireEvent.click(screen.getByRole('button', { name: 'Remove level 1' }));
  await waitFor(() => expect(confirm).toHaveBeenCalled());
  await waitFor(() => expect(screen.getByRole('button', { name: 'Save hierarchy' })).toBeEnabled());
  fireEvent.click(screen.getByRole('button', { name: 'Save hierarchy' }));
  await waitFor(() => expect(rpc).toHaveBeenCalledWith('save_approval_hierarchy', { _plant: '2007', _type: 'DMR', _roles: ['approver'], _users: ['user56'] }));
  await waitFor(() => expect(screen.getByRole('button', { name: 'Remove level 1' })).toBeEnabled());
  confirm.mockResolvedValue(true);
  fireEvent.click(screen.getByRole('button', { name: 'Remove level 1' }));
  await waitFor(() => expect(screen.getByRole('button', { name: 'Save hierarchy' })).toBeDisabled());
  expect(rpc).toHaveBeenCalledTimes(1);
});
it.each([['DMR','GRN'],['DSR','SES']])('%s saves Automatic-only with Manual unchecked',async(type,kind)=>{
 await openHierarchy(type);
 const manual=screen.getByRole('checkbox',{name:`${kind} Manual`});
 const automatic=screen.getByRole('checkbox',{name:`${kind} Automatic`});
 expect(manual).toBeEnabled();
 if(automatic.getAttribute('aria-checked')!=='true')fireEvent.click(automatic);
 fireEvent.click(manual);
 fireEvent.click(screen.getByRole('button',{name:'Save posting settings'}));
 await waitFor(()=>expect(save).toHaveBeenCalledWith('2007',type,[{posting_kind:kind,posting_mode:'Automatic',manual_enabled:false,automatic_enabled:true}]));
});
it.each([['DMR','GRN'],['DSR','SES']])('%s saves Both and Manual-only',async(type,kind)=>{
 await openHierarchy(type);
 const automatic=screen.getByRole('checkbox',{name:`${kind} Automatic`});
 if(automatic.getAttribute('aria-checked')!=='true')fireEvent.click(automatic);
 fireEvent.click(screen.getByRole('button',{name:'Save posting settings'}));
 await waitFor(()=>expect(save).toHaveBeenCalledWith('2007',type,[{posting_kind:kind,posting_mode:'Automatic',manual_enabled:true,automatic_enabled:true}]));
 fireEvent.click(automatic);
 fireEvent.click(screen.getByRole('button',{name:'Save posting settings'}));
 await waitFor(()=>expect(save).toHaveBeenLastCalledWith('2007',type,[{posting_kind:kind,posting_mode:'Manual',manual_enabled:true,automatic_enabled:false}]));
});
it('does not allow saving neither option',async()=>{
 await openHierarchy();
 fireEvent.click(screen.getByRole('checkbox',{name:'GRN Automatic'}));
 fireEvent.click(screen.getByRole('checkbox',{name:'GRN Manual'}));
 expect(screen.getByRole('button',{name:'Save posting settings'})).toBeDisabled();
 expect(save).not.toHaveBeenCalled();
});

it('confirmed hierarchy deletion reloads the missing hierarchy and survives remount',async()=>{
 await openHierarchy();confirm.mockResolvedValue(true);
 rpc.mockImplementation(async(name)=>{if(name==='delete_approval_hierarchy')hierarchyRead.mockResolvedValue({data:null,error:null});return {error:null};});
 fireEvent.click(screen.getByRole('button',{name:'Delete hierarchy'}));
 await waitFor(()=>expect(rpc).toHaveBeenCalledExactlyOnceWith('delete_approval_hierarchy',{_plant:'2007',_type:'DMR'}));
 await waitFor(()=>expect(screen.getByRole('button',{name:'Delete hierarchy'})).toBeDisabled());
 expect(screen.queryByRole('button',{name:'Remove level 1'})).toBeNull();
 cleanup();
 render(<ApprovalHierarchyTab plants={[{id:'2007',code:'2007',name:'2007',status:'active',deleted_at:null} as PlantRow]} roles={[]}/>);
 fireEvent.change(screen.getAllByLabelText('Test selection')[0],{target:{value:'2007'}});
 await waitFor(()=>expect(hierarchyRead).toHaveBeenCalledTimes(3));
 expect(screen.queryByRole('button',{name:'Remove level 1'})).toBeNull();
});
it('cancelled hierarchy deletion never sends a delete and preserves the levels',async()=>{
 await openHierarchy();fireEvent.click(screen.getByRole('button',{name:'Delete hierarchy'}));
 await waitFor(()=>expect(confirm).toHaveBeenCalled());
 await waitFor(()=>expect(screen.getByRole('button',{name:'Delete hierarchy'})).toBeEnabled());
 expect(rpc).not.toHaveBeenCalled();expect(screen.getByRole('button',{name:'Remove level 1'})).toBeInTheDocument();
});
it('server refusal preserves hierarchy and releases the busy state',async()=>{
 await openHierarchy();confirm.mockResolvedValue(true);rpc.mockResolvedValue({error:{message:'Complete pending approval requests'}});
 fireEvent.click(screen.getByRole('button',{name:'Delete hierarchy'}));
 await waitFor(()=>expect(rpc).toHaveBeenCalledTimes(1));
 await waitFor(()=>expect(screen.getByRole('button',{name:'Delete hierarchy'})).toBeEnabled());
 expect(screen.getByRole('button',{name:'Remove level 1'})).toBeInTheDocument();
});
it('cannot delete without hierarchy edit permission',async()=>{
 await openHierarchy();access.allowed=false;
 fireEvent.change(screen.getAllByLabelText('Test selection')[1],{target:{value:'DSR'}});
 await waitFor(()=>expect(screen.getByRole('button',{name:'Delete hierarchy'})).toBeDisabled());
 fireEvent.click(screen.getByRole('button',{name:'Delete hierarchy'}));expect(rpc).not.toHaveBeenCalled();
});
