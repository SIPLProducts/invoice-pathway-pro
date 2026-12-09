import { beforeEach, describe, it, expect, vi } from 'vitest';
const {rpc,invoke}=vi.hoisted(()=>({rpc:vi.fn(),invoke:vi.fn()}));
vi.mock('@/integrations/supabase/client',()=>({supabase:{rpc,functions:{invoke}}}));
import { approvalAction, approvalControls, receiptActorAllowed, type Approval } from './receiptApprovals';
describe('approval action contract', () => {
 beforeEach(()=>{rpc.mockReset();rpc.mockResolvedValue({error:null});invoke.mockReset();invoke.mockResolvedValue({data:{approvalId:'A1'},error:null});});
 it('verifies the selected DMR plant server-side before submission',async()=>{await approvalAction('G1','submit','P1');expect(invoke).toHaveBeenCalledWith('dmr-plants',expect.objectContaining({body:expect.objectContaining({action:'submit',gateId:'G1',plantId:'P1'})}));expect(rpc).not.toHaveBeenCalled();});
 it('passes current level and round to prevent stale approval',async()=>{await approvalAction('G1','approve',undefined,'Reviewed',{current_level:2,round:3} as Approval);expect(rpc).toHaveBeenCalledWith('receipt_approval_action',expect.objectContaining({_action:'approve',_expected_level:2,_expected_round:3}));});
 it('preserves rejection reason',async()=>{await approvalAction('G1','reject',undefined,'Wrong quantity');expect(rpc).toHaveBeenCalledWith('receipt_approval_action',expect.objectContaining({_action:'reject',_comment:'Wrong quantity'}));});
 it('reverifies the plant when resubmitting with the rejected version',async()=>{await approvalAction('G1','resubmit',undefined,'Corrected',{current_level:2,round:1} as Approval);expect(invoke).toHaveBeenCalledWith('dmr-plants',expect.objectContaining({body:expect.objectContaining({action:'resubmit',expectedLevel:2,expectedRound:1})}));expect(rpc).not.toHaveBeenCalled();});
 it('does not fall back to unverified submission after plant verification fails',async()=>{invoke.mockResolvedValue({data:{error:'DMR plant differs'},error:null});await expect(approvalAction('G1','submit','P2')).rejects.toThrow('DMR plant differs');expect(rpc).not.toHaveBeenCalled();});
 it('propagates server rejection without claiming success',async()=>{rpc.mockResolvedValue({error:new Error('Not authorized')});await expect(approvalAction('G1','approve')).rejects.toThrow('Not authorized');});
 it('checks the specific receipt and level rather than authorizing everyone sharing the role',async()=>{
  rpc.mockResolvedValue({data:true,error:null});
  expect(await receiptActorAllowed('2007260081',2)).toBe(true);
  expect(rpc).toHaveBeenCalledWith('receipt_approval_actor_allowed',{_gate:'2007260081',_level:2});
  rpc.mockResolvedValue({data:false,error:null});
  expect(await receiptActorAllowed('2007260081',2)).toBe(false);
 });
 it('does not authorize a decision when the selected-user eligibility read fails',async()=>{
  rpc.mockResolvedValue({data:null,error:new Error('Eligibility unavailable')});
  await expect(receiptActorAllowed('2007260081',1)).rejects.toThrow('Eligibility unavailable');
 });
});
describe('receipt approval action eligibility',()=>{
 const request=(status:string)=>({status,submitted_by:'owner'} as Approval);
 it('offers decisions only for the current pending approver',()=>expect(approvalControls(request('Pending'),'approver',true,true,true).decide).toBe(true));
 it('blocks an approver outside the current level or plant',()=>expect(approvalControls(request('Pending'),'approver',true,true,false).decide).toBe(false));
 it('requires approval screen access',()=>expect(approvalControls(request('Pending'),'approver',true,false,true).decide).toBe(false));
 it('allows the submitter to resubmit a rejected receipt',()=>expect(approvalControls(request('Rejected'),'owner',true,true,false).resubmit).toBe(true));
 it('does not let another user resubmit',()=>expect(approvalControls(request('Rejected'),'other',true,true,true).resubmit).toBe(false));
 it('does not let a pending receipt be resubmitted',()=>expect(approvalControls(request('Pending'),'owner',true,true,true).resubmit).toBe(false));
 it('blocks decisions after rejection',()=>expect(approvalControls(request('Rejected'),'owner',true,true,true).decide).toBe(false));
 it('blocks decisions after final approval',()=>expect(approvalControls(request('Approved'),'owner',true,true,true).decide).toBe(false));
 it('does not resubmit an approved receipt',()=>expect(approvalControls(request('Approved'),'owner',true,true,true).resubmit).toBe(false));
 it('lets the original submitter start a fresh round only after verified GRN cancellation',()=>expect(approvalControls(request('Approved'),'owner',true,true,true,'submission',true).resubmit).toBe(true));
 it('never restarts a pending round even with old cancellation evidence',()=>expect(approvalControls(request('Pending'),'owner',true,true,true,'submission',true).resubmit).toBe(false));
 it('does not let another user restart cancelled GRN approval',()=>expect(approvalControls(request('Approved'),'other',true,true,true,'submission',true).resubmit).toBe(false));
 it('All DMR submission mode cannot approve or reject even for the current approver',()=>expect(approvalControls(request('Pending'),'owner',true,true,true,'submission').decide).toBe(false));
 it('All DMR submission mode allows submitting an unsubmitted receipt',()=>expect(approvalControls(null,'owner',true,true,true,'submission').submit).toBe(true));
 it('All DMR submission mode blocks duplicate submission of a pending receipt',()=>expect(approvalControls(request('Pending'),'owner',true,true,true,'submission').submit).toBe(false));
 it('All DMR submission mode preserves rejected receipt resubmission by its owner',()=>expect(approvalControls(request('Rejected'),'owner',true,true,true,'submission').resubmit).toBe(true));
});
