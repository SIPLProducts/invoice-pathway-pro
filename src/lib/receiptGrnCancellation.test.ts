import { beforeEach, expect, it, vi } from 'vitest';
import type { Posting } from './receiptPosting';
const mocks = vi.hoisted(() => ({ invoke:vi.fn(), notify:vi.fn(), scope:{ready:true,plant:{id:'plant'},role:{id:'role'}} as {ready:boolean;plant:unknown;role:{id:string}|null} }));
vi.mock('@/integrations/supabase/client',()=>({supabase:{functions:{invoke:mocks.invoke}}}));
vi.mock('./userScope',async importOriginal=>({...await importOriginal<typeof import('./userScope')>(),getUserScope:()=>mocks.scope}));
vi.mock('./receiptUpdates',()=>({notifyReceiptUpdate:mocks.notify}));
import { cancelReceiptGrn, receiptGrnCancellationAccess } from './receiptGrnCancellation';
beforeEach(()=>{vi.clearAllMocks();mocks.scope.role={id:'role'};mocks.invoke.mockResolvedValue({data:{allowed:true,ok:true,verified:true},error:null});});
it('checks receipt and selected role without sending an SAP cancellation',async()=>{
 expect((await receiptGrnCancellationAccess('2007260107')).allowed).toBe(true);
 expect(mocks.invoke).toHaveBeenCalledWith('cancel-receipt-grn',{body:{action:'check',gateId:'2007260107',roleId:'role'}});expect(mocks.notify).not.toHaveBeenCalled();
});
it('sends the exact original posting snapshot and round, not an SAP path or payload',async()=>{
 const job={gate_id:'2007260107',updated_at:'2026-12-11T09:00:00Z',documents:[{material_doc:'5000001882',material_doc_year:'2026'}]} as unknown as Posting;
 await cancelReceiptGrn(job,1);
 expect(mocks.invoke).toHaveBeenCalledWith('cancel-receipt-grn',{body:{action:'cancel',gateId:job.gate_id,roleId:'role',expectedUpdated:job.updated_at,expectedRound:1,documents:job.documents}});expect(mocks.notify).toHaveBeenCalledTimes(1);
});
it('does not dispatch without a selected assigned role',async()=>{mocks.scope.role=null;await expect(receiptGrnCancellationAccess('2007260107')).rejects.toThrow('Select an assigned Plant and Role');expect(mocks.invoke).not.toHaveBeenCalled();});
