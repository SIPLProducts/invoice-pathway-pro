import { beforeEach, expect, it, vi } from 'vitest';
import { canSelectApprovalRole, historyComments, loadDecisionHistory, loadPlantApprovalPeople, personLabel, rolePeopleLabel, type DecisionHistoryEntry } from './approvalPeople';
import type { RoleRow } from './rbac';
const {rpc}=vi.hoisted(()=>({rpc:vi.fn()}));
vi.mock('@/integrations/supabase/client',()=>({supabase:{rpc}}));
beforeEach(()=>rpc.mockReset());
const role={id:'r1',status:'active',deleted_at:null} as RoleRow;
const people=[{role_id:'r1',people:[{user_id:'user56',name:'Sunil Kumar',sap_user_id:'0056'},{user_id:'user2',name:'Approver 2',sap_user_id:'002'}]}];
const event={id:'event',action:'approve',level:1,round:1,comment:'Accepted',created_at:'2026-12-09T08:00:00Z',name:'Original Approver',sap_user_id:'001'};
it('only permits roles with eligible people',()=>{
 expect(canSelectApprovalRole(role,people)).toBe(true);
 expect(canSelectApprovalRole(role,[{role_id:'r1',people:[]}])).toBe(false);
 expect(canSelectApprovalRole({...role,status:'inactive'},people)).toBe(false);
 expect(canSelectApprovalRole({...role,deleted_at:'2026-12-09'},people)).toBe(false);
});
it('keeps each name paired with its own SAP User ID',()=>{
 expect(rolePeopleLabel(people,'r1')).toBe('Sunil Kumar · SAP User ID: 0056; Approver 2 · SAP User ID: 002');
});
it('distinguishes missing identity without substituting a current approver',()=>{
 expect(personLabel({name:null,sap_user_id:null})).toBe('User name unavailable · SAP User ID: Unavailable');
 expect(personLabel(event)).toBe('Original Approver · SAP User ID: 001');
});
it('includes submission approval and rejection comments but not blank comments',()=>{
 const rows=['submit','approve','reject'].map((action,i)=>({...event,id:String(i),action}));
 expect(historyComments([...rows,{...event,id:'blank',comment:'  '}])).toEqual(rows);
});
it('loads every history page and preserves the recorded actor',async()=>{
 rpc.mockResolvedValueOnce({data:Array.from({length:1000},(_,i)=>({...event,id:String(i)})),error:null}).mockResolvedValueOnce({data:[{...event,id:'1000',name:'Previous Approver'}],error:null});
 const rows=await loadDecisionHistory('2007260081');
 expect(rows).toHaveLength(1001);
 expect(rows[1000].name).toBe('Previous Approver');
 expect(rpc.mock.calls[1]).toEqual(['get_receipt_decision_history',{_gate:'2007260081',_offset:1000}]);
});
it('requests only the selected plant',async()=>{
 rpc.mockResolvedValue({data:people,error:null});
 expect(await loadPlantApprovalPeople('2007')).toEqual(people);
 expect(rpc).toHaveBeenCalledWith('get_plant_approval_people',{_plant:'2007'});
});
it('does not treat denied reads as an empty approver list',async()=>{
 rpc.mockResolvedValue({data:null,error:new Error('Permission required')});
 await expect(loadPlantApprovalPeople('2007')).rejects.toThrow('Permission required');
 await expect(loadDecisionHistory('2007260081')).rejects.toThrow('Permission required');
});