import { expect, it } from 'vitest';
import type { Approval } from './receiptApprovals';
import type { DecisionHistoryEntry } from './approvalPeople';
import { approvalMatrix } from './approvalMatrix';

const approval = { gate_id:'2007260081', role_ids:['r1','r2','r3'], current_level:2, round:2, status:'Pending' } as Approval;
const people = [
 {gate_id:approval.gate_id,level:1,role_id:'r1',names:['Sunil','Other'],people:[{name:'Sunil',sap_user_id:'0056'},{name:'Other',sap_user_id:'0088'}]},
 {gate_id:approval.gate_id,level:2,role_id:'r2',names:['Next'],people:[{name:'Next',sap_user_id:'0099'}]},
 {gate_id:approval.gate_id,level:3,role_id:'r3',names:[],people:[]},
];
const decision = {id:'d1',action:'approve',round:2,level:1,comment:'',created_at:'2026-12-09T09:00:00Z',name:'Sunil',sap_user_id:'0056'} as DecisionHistoryEntry;
it('uses the actual approval author including decisions without comments, not all eligible people',()=>{
 const matrix=approvalMatrix(approval,people,[decision]);
 expect(matrix.levels[0].approvedBy).toEqual(decision);
 expect(matrix.levels[0].people.map(x=>x.userId)).toEqual(['0056','0088']);
 expect(matrix.levels[0].stage).toBe('Approved');
});
it('identifies the current and next levels and keeps empty assignments visible',()=>{
 const matrix=approvalMatrix(approval,people,[decision]);
 expect(matrix.current?.level).toBe(2);expect(matrix.next?.level).toBe(3);
 expect(matrix.levels.map(x=>x.stage)).toEqual(['Approved','Awaiting approval','Upcoming']);
 expect(matrix.next?.people[0].name).toBe('No active approver assigned');
});
it('does not reuse approval decisions from an older round',()=>{
 const matrix=approvalMatrix({...approval,current_level:1},people,[{...decision,round:1}]);
 expect(matrix.levels[0].approvedBy).toBeUndefined();expect(matrix.levels[0].stage).toBe('Awaiting approval');
});
it('has no next level at the final pending stage',()=>{
 const matrix=approvalMatrix({...approval,current_level:3},people,[decision]);
 expect(matrix.current?.level).toBe(3);expect(matrix.next).toBeUndefined();
});
it('completed requests have no pending or next approver',()=>{
 const matrix=approvalMatrix({...approval,status:'Approved',current_level:3},people,[decision]);
 expect(matrix.summary).toBe('All levels approved');expect(matrix.current).toBeUndefined();expect(matrix.next).toBeUndefined();
 expect(matrix.levels[1].stage).toBe('Completed · decision unavailable');
});
it('identifies the actual rejecting actor and stops later levels',()=>{
 const rejection={...decision,id:'reject',action:'reject',level:2,name:'Next',sap_user_id:'0099'};
 const matrix=approvalMatrix({...approval,status:'Rejected'},people,[decision,rejection]);
 expect(matrix.summary).toBe('Rejected at Level 2');expect(matrix.levels[1].rejectedBy).toEqual(rejection);
 expect(matrix.levels[2].stage).toBe('Not reached');expect(matrix.next).toBeUndefined();
});
it('never substitutes an eligible person when the recorded author is unavailable',()=>{
 const matrix=approvalMatrix(approval,people,[{...decision,name:null,sap_user_id:null}]);
 expect(matrix.levels[0].approvedBy?.name).toBeNull();expect(matrix.levels[0].approvedBy?.sap_user_id).toBeNull();
});
it('retains a rejected stage even when the recorded decision is unavailable',()=>{
 const matrix=approvalMatrix({...approval,status:'Rejected'},people,[]);
 expect(matrix.levels[1].stage).toBe('Rejected');expect(matrix.levels[1].rejectedBy).toBeUndefined();
 expect(matrix.levels[2].stage).toBe('Not reached');
});
it('matches decisions by level and uses the latest recorded decision deterministically',()=>{
 const later={...decision,id:'d2',name:'Other',sap_user_id:'0088',created_at:'2026-12-09T09:01:00Z'};
 const matrix=approvalMatrix(approval,people,[later,decision,{...decision,level:99}]);
 expect(matrix.levels[0].approvedBy?.sap_user_id).toBe('0088');expect(matrix.levels[1].approvedBy).toBeUndefined();
});