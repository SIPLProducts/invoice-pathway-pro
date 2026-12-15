import { beforeEach, describe, expect, it, vi } from 'vitest';
import { postingConfigRows, postingRouteChoices, loadApprovalPostingConfigs, saveApprovalPostingConfigs } from './approvalPostingConfig';
const { rpc } = vi.hoisted(() => ({ rpc: vi.fn(async () => ({ error: null, data: [] as unknown[] })) }));
vi.mock('@/integrations/supabase/client', () => ({ supabase: { rpc } }));
beforeEach(()=>rpc.mockClear());
describe('independent posting choices', () => {
 it.each([['DMR','GRN'],['DSR','SES']])('%s persists Manual-only, Automatic-only and Both independently',async(type,kind)=>{
  for(const [manual,automatic] of [[true,false],[false,true],[true,true]]){
   const row={posting_kind:kind,posting_mode:automatic?'Automatic':'Manual',manual_enabled:manual,automatic_enabled:automatic};
   await saveApprovalPostingConfigs('plant',type,[row]);
   expect(rpc).toHaveBeenLastCalledWith('save_approval_posting_configs',{_plant:'plant',_type:type,_rows:[row]});
   rpc.mockResolvedValueOnce({error:null,data:[row]});
   expect(await loadApprovalPostingConfigs('plant',type)).toEqual([row]);
  }
 });
 it('preserves existing Automatic as Both and Manual as Manual-only',()=>{
  expect(postingRouteChoices({posting_kind:'GRN',posting_mode:'Automatic'})).toEqual({manual_enabled:true,automatic_enabled:true});
  expect(postingRouteChoices({posting_kind:'SES',posting_mode:'Manual'})).toEqual({manual_enabled:true,automatic_enabled:false});
 });
 it('rejects neither selected and empty settings before saving',async()=>{
  await expect(saveApprovalPostingConfigs('plant','DMR',[])).rejects.toThrow('at least one');
  expect(()=>postingConfigRows([{posting_kind:'GRN',posting_mode:'Manual',manual_enabled:false,automatic_enabled:false}])).toThrow('Select Manual or Automatic');
  expect(rpc).not.toHaveBeenCalled();
 });
 it('rejects duplicate targets',()=>{
  expect(()=>postingConfigRows([{posting_kind:'GRN',posting_mode:'Manual'},{posting_kind:'GRN',posting_mode:'Automatic'}])).toThrow('Only one GRN row');
 });
 it.each([['DMR','SES'],['DSR','GRN']])('%s rejects mismatched %s',async(type,kind)=>{
  await expect(saveApprovalPostingConfigs('plant',type,[{posting_kind:kind,posting_mode:'Automatic'}])).rejects.toThrow('supports only');
 });
});
