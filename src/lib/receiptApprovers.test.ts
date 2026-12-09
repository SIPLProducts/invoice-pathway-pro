import { beforeEach, expect, it, vi } from 'vitest';
import type { Approval } from './receiptApprovals';
import { approverNames, approvalLevelStatus, loadReceiptApprovers } from './receiptApprovers';
const { rpc }=vi.hoisted(()=>({rpc:vi.fn()}));
vi.mock('@/integrations/supabase/client',()=>({supabase:{rpc}}));
const approval={gate_id:'2007260081',role_ids:['role1','role2','role3'],current_level:2,status:'Pending'} as Approval;
beforeEach(()=>rpc.mockReset());
it('matches the receipt, level and snapshot role rather than another DMR',()=>{
 expect(approverNames([{gate_id:'other',level:2,role_id:'role2',names:['Wrong']},{gate_id:'2007260081',level:2,role_id:'role2',names:['Sunil Kumar']}],approval)).toBe('Sunil Kumar');
});
it('preserves all eligible people at the same level',()=>{
 expect(approverNames([{gate_id:approval.gate_id,level:2,role_id:'role2',names:['Sunil Kumar','Approver 2']}],approval)).toBe('Sunil Kumar, Approver 2');
});
it('distinguishes no assignments from unavailable data',()=>{
 expect(approverNames([{gate_id:approval.gate_id,level:2,role_id:'role2',names:[]}],approval)).toBe('No active approver assigned');
 expect(approverNames([],approval)).toBe('Approver names unavailable');
});
it('marks only the pending level awaiting decision',()=>{
 expect([1,2,3].map(level=>approvalLevelStatus(approval,level))).toEqual(['Completed','Awaiting decision','Upcoming']);
});
it('never labels approved or rejected requests awaiting decision',()=>{
 expect(approvalLevelStatus({...approval,status:'Approved'},3)).toBe('Completed');
 expect(approvalLevelStatus({...approval,status:'Rejected'},2)).toBe('Rejected');
});
it('deduplicates and batches receipt-only requests at 200',async()=>{
 rpc.mockResolvedValue({data:[],error:null});
 await loadReceiptApprovers([...Array.from({length:201},(_,i)=>String(i)),'0']);
 expect(rpc).toHaveBeenCalledTimes(2);
 expect(rpc.mock.calls[0][1]._gates).toHaveLength(200);
 expect(rpc.mock.calls[1]).toEqual(['get_receipt_approver_names',{_gates:['200']}]);
});
it('fails distinctly on an unauthorized name lookup',async()=>{
 rpc.mockResolvedValue({data:null,error:new Error('Permission required')});
 await expect(loadReceiptApprovers(['2007260081'])).rejects.toThrow('Permission required');
});