import { useEffect, useState } from 'react';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Textarea } from '@/components/ui/textarea';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/lib/auth';
import { fetchPlants, fetchRoles, type PlantRow, type RoleRow } from '@/lib/rbac';
import { approvalAction, approvalControls, type Approval, type ApprovalAction, type ApprovalPanelMode } from '@/lib/receiptApprovals';
import type { Tables } from '@/integrations/supabase/types';
import { toast } from 'sonner';
import { ReceiptPostingPanel } from './ReceiptPostingPanel';
import { notifyReceiptUpdate, useReceiptUpdates } from '@/lib/receiptUpdates';
import { GrnCancellationButton } from './GrnCancellationButton';
import { useDmrPlants } from '@/hooks/useDmrPlants';
import { resolveDmrApprovalPlant } from '@/lib/dmrPlants';
import { DmrPlantSourceStatus } from './DmrPlantSourceStatus';
import { MessageInfo } from './MessageInfo';
import { InfoIcon } from './InfoIcon';
import { loadReceiptApprovers, approverNames, approvalLevelStatus, type ReceiptApprovers } from '@/lib/receiptApprovers';
export function ReceiptApprovalPanel({ gateId, onClose, onChanged, mode = 'full' }: { gateId: string; onClose: () => void; onChanged?: () => void; mode?: ApprovalPanelMode }) {
 const { user, can } = useAuth();
 const source=useDmrPlants();
 const [approval,setApproval] = useState<Approval|null>(null);
 const [plants,setPlants] = useState<PlantRow[]>([]);
 const [roles,setRoles] = useState<RoleRow[]>([]);
 const [approvers,setApprovers] = useState<ReceiptApprovers[]>([]);
 const [approverError,setApproverError] = useState('');
 const [events,setEvents] = useState<Tables<'approval_decisions'>[]>([]);
 const [receiptType,setReceiptType] = useState('');
 const [hierarchyReady,setHierarchyReady] = useState(false);
 const [hierarchyLoading,setHierarchyLoading] = useState(false);
 const [hierarchyError,setHierarchyError] = useState('');
 const [comment,setComment] = useState('');
 const [allowed,setAllowed] = useState(false);
 const [loading,setLoading] = useState(true);
 const [error,setError] = useState('');
 const [busy,setBusy] = useState(false);
 const [version,setVersion] = useState(0);
 const [grnState,setGrnState] = useState('');
 useReceiptUpdates(()=>setVersion(v=>v+1));
 useEffect(() => {
  let cancelled=false;
  setLoading(true);setError('');setAllowed(false);setApprovers([]);setApproverError('');
  async function load() {
   try {
    const [result,p,r,posting,receipt] = await Promise.all([supabase.from('receipt_approvals').select('*').eq('gate_id',gateId).maybeSingle(),fetchPlants(),fetchRoles(),supabase.from('receipt_postings').select('state,verified_cancellation').eq('gate_id',gateId).eq('kind','GRN').maybeSingle(),supabase.from('receipt_records').select('receipt_type').eq('gate_id',gateId).maybeSingle()]);
    if(result.error) throw result.error;
    if(receipt.error) throw receipt.error;
    if(!cancelled)setReceiptType(receipt.data?.receipt_type??'');
    const a=result.data;
    if(a) {
     try { const names=await loadReceiptApprovers([gateId]);if(!cancelled)setApprovers(names); }
     catch { if(!cancelled)setApproverError('Approver names unavailable'); }
    }
    const history: Tables<'approval_decisions'>[]=[];
    if(a) {
     for(let start=0;;start+=1000) {
      const e=await supabase.from('approval_decisions').select('*').eq('approval_id',a.id).order('created_at',{ascending:false}).order('id').range(start,start+999);
      if(e.error) throw e.error;history.push(...(e.data??[]));if(!e.data || e.data.length<1000) break;
     }
    }
    let eligible=false;
    if(mode === 'full' && a?.status==='Pending') {
     const role=a.role_ids[a.current_level-1];
     if(role){const res=await supabase.rpc('approval_actor_allowed',{_plant:a.plant_id,_role:role});if(res.error) throw res.error;eligible=res.data;}
    }
    if(!cancelled){setApproval(a);setPlants(p);setRoles(r);setEvents(history);setAllowed(eligible);setGrnState(posting.error ? '' : posting.data?.state === 'Cancelled' && posting.data.verified_cancellation ? 'Cancelled' : posting.data?.state ?? '');}
   } catch(e){if(!cancelled)setError(e instanceof Error ? e.message : String((e as {message?:string}).message??'Approval could not be loaded'));}
   finally{if(!cancelled)setLoading(false);}
  }
  void load();return()=>{cancelled=true;};
 },[gateId,version,mode]);
 let resolvedPlant: PlantRow|undefined;
 let plantError=source.sourceError;
 if(source.data&&!plantError){try{resolvedPlant=resolveDmrApprovalPlant(source.data.rows,gateId,source.data.rowKey,source.data.path,source.data.plants,approval?.plant_id);}catch(e){plantError=e instanceof Error?e.message:'DMR plant could not be resolved.';}}
 const resolvedId=resolvedPlant?.id;
 useEffect(()=>{
  let cancelled=false;setHierarchyReady(false);setHierarchyError('');
  if(!resolvedId||!receiptType){setHierarchyLoading(false);return;}
  setHierarchyLoading(true);
  supabase.from('approval_hierarchies').select('id').eq('plant_id',resolvedId).eq('receipt_type',receiptType).maybeSingle().then(({data,error})=>{if(cancelled)return;setHierarchyReady(!!data&&!error);setHierarchyError(error?error.message:!data?'No approval hierarchy configured for this DMR plant and receipt type.':'');setHierarchyLoading(false);});
  return()=>{cancelled=true;};
 },[resolvedId,receiptType,version]);
 async function act(action: ApprovalAction) {
  if (busy || loading || error) return;
  if ((action === 'submit' && !controls.submit) || (action === 'resubmit' && !controls.resubmit) || ((action === 'approve' || action === 'reject') && !controls.decide)) return;
  if((action==='submit'||action==='resubmit')&&(source.loading||plantError||!resolvedPlant||!hierarchyReady||hierarchyLoading)) return;
  setBusy(true);
  try {await approvalAction(gateId,action,resolvedId,comment,approval??undefined);setComment('');setVersion(v=>v+1);notifyReceiptUpdate();onChanged?.();toast.success(action==='approve'?'Approval recorded':action==='reject'?'Receipt rejected': 'Receipt submitted for approval');if(mode === 'submission') onClose();}
  catch(e){toast.error((e as {message?:string}).message??'Action failed');setVersion(v=>v+1);}
  finally{setBusy(false);}
 }
 const roleName=(id:string)=>roles.find(r=>r.id===id)?.name??'Unavailable role';
 const controls=approvalControls(approval,user?.id,can('dmr'),can('approvals'),allowed,mode,grnState==='Cancelled');
 return <Dialog open onOpenChange={open=>!open&&!busy&&onClose()}><DialogContent className="max-h-[85dvh] max-w-2xl overflow-auto"><DialogHeader><DialogTitle className="break-words pr-6">{mode === 'submission' ? 'Submit for approval' : 'Receipt approval'} — {gateId}</DialogTitle><div className="flex items-center gap-1"><DialogDescription>{approval ? `${approval.receipt_type} · ${plants.find(p=>p.id===approval.plant_id)?.code??'Plant'} · ${approval.status} · Round ${approval.round}` : 'Not submitted'}</DialogDescription><InfoIcon label="Approval status"><p>{approval?.status === 'Approved' ? 'Approved means all configured approval levels are complete. It does not by itself mean SAP posting succeeded; check SAP posting below for the actual outcome and Material Document.' : approval?.status === 'Pending' ? 'Pending means the request is waiting for the current approval level’s decision.' : approval?.status === 'Rejected' ? 'Rejected means an approver rejected the request. Review the reason before submitting again.' : 'Not submitted means this receipt has not been sent through the approval levels.'}</p><p>Round is the submission or resubmission cycle. Level is the configured approval step.</p></InfoIcon></div></DialogHeader>
 {loading?<p role="status">Loading approval…</p>:error?<div className="flex flex-wrap items-center gap-2"><MessageInfo summary="Approval could not be loaded"><p>{error}</p><p>Resolve the issue above, then retry. No approval decision or SAP posting was sent.</p></MessageInfo><Button variant="outline" onClick={()=>setVersion(v=>v+1)}>Retry</Button></div>:<>
 {approval ? <section aria-label="DMR approver list" className="space-y-3"><h3 className="font-semibold">Approvers</h3><ol className="space-y-3">{approval.role_ids.map((id,i)=>{const current=approval.status==='Pending'&&i+1===approval.current_level;return <li key={`${id}:${i}`} aria-current={current?'step':undefined} className={`border-l-2 pl-3 text-sm ${current?'border-primary':'border-border'}`}><p className={current?'font-semibold text-primary':'font-medium'}>Level {i+1} · {roleName(id)} · {approvalLevelStatus(approval,i+1)}</p><p className="whitespace-pre-wrap break-words">{approverError||approverNames(approvers,approval,i+1)}</p></li>;})}</ol>{approverError&&<Button variant="outline" onClick={()=>setVersion(v=>v+1)}>Retry approver names</Button>}</section>:can('dmr')&&<Select value={resolvedId??''} disabled><SelectTrigger aria-label="Approval plant"><SelectValue placeholder="DMR plant unavailable"/></SelectTrigger><SelectContent>{resolvedPlant&&<SelectItem value={resolvedPlant.id}>{resolvedPlant.code}{resolvedPlant.name!==resolvedPlant.code?` — ${resolvedPlant.name}`:''}</SelectItem>}</SelectContent></Select>}
 {(controls.submit||controls.resubmit)&&<><DmrPlantSourceStatus loading={source.loading||hierarchyLoading} error={plantError} refresh={()=>{source.refresh();setVersion(v=>v+1);}}/>{hierarchyError&&<MessageInfo summary="Approval hierarchy unavailable"><p>{hierarchyError}</p><p>Ask an administrator to configure the approval levels for plant {resolvedPlant?.code} and receipt type {receiptType}, then reopen this request.</p></MessageInfo>}{!receiptType&&<MessageInfo summary="Receipt type needs updating."><p><strong>Why submission is blocked:</strong> Receipt {gateId} exists in SAP, but its receipt type has not been registered in this app.</p><p><strong>What to do:</strong> Ask an administrator to open All DMR, click “Update Unknown to DMR”, review the receipt list, and click “Confirm DMR update”. Then reopen this request and submit it for approval.</p><p><strong>Do not create the DMR again.</strong> Changing the plant or retrying plants will not fix this issue.</p></MessageInfo>}{!source.loading&&!source.sourceError&&!plantError&&!resolvedPlant&&<p role="alert" className="text-sm text-destructive">DMR plant unavailable.</p>}</>}
 {(controls.submit || controls.decide || controls.resubmit)&&<Textarea aria-label="Approval comment" placeholder="Comment / rejection reason" maxLength={2000} value={comment} onChange={e=>setComment(e.target.value)} disabled={busy}/>}
 <div className="flex flex-wrap gap-2">
 {controls.submit&&<Button variant="success" disabled={busy||source.loading||!!plantError||!resolvedId||!hierarchyReady||hierarchyLoading} onClick={()=>void act('submit')}>Submit for approval</Button>}
 {controls.decide&&<><Button variant="success" disabled={busy} onClick={()=>void act('approve')}>Approve</Button><Button variant="destructiveOutline" disabled={busy||!comment.trim()} onClick={()=>void act('reject')}>Reject</Button></>}
 {controls.resubmit&&<Button variant="success" disabled={busy||source.loading||!!plantError||!resolvedId||!hierarchyReady||hierarchyLoading} onClick={()=>void act('resubmit')}>{grnState==='Cancelled' ? 'Submit again for approval' : 'Resubmit'}</Button>}
 {mode === 'submission' && grnState === 'Posted' && <GrnCancellationButton gateId={gateId} disabled={busy} onVerified={()=>setVersion(v=>v+1)}/>}
 </div>
 <div className="flex items-center gap-1"><h3 className="font-semibold">Decision history</h3><InfoIcon label="Decision history"><p>Submit or Resubmit sends the request to the configured approvers. Approve records a decision for one level; Reject records a rejection.</p><p>Level is the approval step, and Round is the submission cycle. Final approval can trigger the configured automatic SAP posting; only a successful SAP response supplies the Material Document shown below.</p></InfoIcon></div>
 {!events.length?<p className="text-sm text-muted-foreground">No decisions recorded.</p>:<ol className="space-y-3">{events.map(e=><li key={e.id} className={`border-l-2 pl-3 ${e.action === 'reject' ? 'border-destructive' : 'border-primary'}`}><p className="font-medium capitalize">{e.action} · Level {e.level} · Round {e.round}</p><p className="break-all text-xs text-muted-foreground">{new Date(e.created_at).toLocaleString()} · User {e.user_id}</p>{e.comment&&<p className="whitespace-pre-wrap break-words text-sm">{e.comment}</p>}</li>)}</ol>}
 </>}
 {mode === 'full' && <ReceiptPostingPanel gateId={gateId} approval={approval}/>}
 </DialogContent></Dialog>;
}
