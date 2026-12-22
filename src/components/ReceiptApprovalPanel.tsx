import { useBrandLoading } from "@/hooks/useBrandLoading";
import { useWorkspaceEdits } from '@/lib/workspaceEdits';
import { scopeHasPlant, rowInScope, useUserScope } from '@/lib/userScope';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Textarea } from '@/components/ui/textarea';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/lib/auth';
import { fetchPlants, fetchRoles, type PlantRow, type RoleRow } from '@/lib/rbac';
import { approvalAction, approvalControls, receiptActorAllowed, type Approval, type ApprovalAction, type ApprovalPanelMode } from '@/lib/receiptApprovals';
import { toast } from 'sonner';
import { ReceiptPostingPanel } from './ReceiptPostingPanel';
import { notifyReceiptUpdate, useReceiptUpdates } from '@/lib/receiptUpdates';
import { GrnCancellationButton } from './GrnCancellationButton';
import { useDmrPlants } from '@/hooks/useDmrPlants';
import { resolveDmrApprovalPlant } from '@/lib/dmrPlants';
import { DmrPlantSourceStatus } from './DmrPlantSourceStatus';
import { MessageInfo } from './MessageInfo';
import { InfoIcon } from './InfoIcon';
import { MissingApprovalHierarchyNotice } from './MissingApprovalHierarchyNotice';
import { findGrnGate } from '@/lib/grnGateData';
import { DmrAttachmentsDialog } from './DmrAttachmentsDialog';
import { Loader2, Paperclip } from 'lucide-react';
import { loadReceiptApprovers, approverIdentityLabel, approvalLevelStatus, type ReceiptApprovers } from '@/lib/receiptApprovers';
export function ReceiptApprovalPanel({ gateId, onClose, onChanged, mode = 'full' }: { gateId: string; onClose: () => void; onChanged?: () => void; mode?: ApprovalPanelMode }) {
 const [attachmentsOpen,setAttachmentsOpen] = useState(false);
 const { user, can } = useAuth();
 const workspace = useUserScope();
 const source=useDmrPlants();
 const [approval,setApproval] = useState<Approval|null>(null);
 const [plants,setPlants] = useState<PlantRow[]>([]);
 const [roles,setRoles] = useState<RoleRow[]>([]);
 const [approvers,setApprovers] = useState<ReceiptApprovers[]>([]);
 const [approverError,setApproverError] = useState('');
 const [receiptType,setReceiptType] = useState('');
 const [hierarchyMissing,setHierarchyMissing] = useState(false);
 const [hierarchyReady,setHierarchyReady] = useState(false);
 const [hierarchyLoading,setHierarchyLoading] = useState(false);
 const [hierarchyError,setHierarchyError] = useState('');
 const [comment,setComment] = useState('');
 const [allowed,setAllowed] = useState(false);
 const [loading,setLoading] = useState(true);
 const [error,setError] = useState('');
 const [busy,setBusy] = useState(false);
 const [activeAction,setActiveAction] = useState<ApprovalAction|null>(null);
 useBrandLoading(busy || loading, busy ? activeAction === "approve" ? "Approving receipt…" : activeAction === "reject" ? "Rejecting receipt…" : "Submitting receipt for approval…" : "Loading approval…", busy ? 10 : 0);
 const [approvedHere,setApprovedHere] = useState(false);
 const actionLock = useRef(false);
 useWorkspaceEdits(!!comment, busy);
 const [version,setVersion] = useState(0);
 const [grnState,setGrnState] = useState('');
 const [postingGate,setPostingGate] = useState<string|null>(null);
 const [postingInteraction,setPostingInteraction] = useState({busy:false,printOpen:false});
 const onPostingInteractionChange = useCallback((state:{busy:boolean;printOpen:boolean})=>setPostingInteraction(state),[]);
 const closeBlocked = busy || postingInteraction.busy || postingInteraction.printOpen;
 useEffect(()=>{setPostingGate(null);setPostingInteraction({busy:false,printOpen:false});setApprovedHere(false);},[gateId]);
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
    if(a && !rowInScope(a,workspace)) throw new Error("This DMR is outside the selected plant.");
    if(a) {
     try { const names=await loadReceiptApprovers([gateId]);if(!cancelled)setApprovers(names); }
     catch { if(!cancelled)setApproverError('Approver names unavailable'); }
    }
    let eligible=false;
    if(mode === 'full' && a?.status==='Pending') {
     eligible=await receiptActorAllowed(gateId,a.current_level);
    }
    if(!cancelled){setApproval(a);setPostingGate(gateId);setPlants(p);setRoles(r);setAllowed(eligible);setGrnState(posting.error ? '' : posting.data?.state === 'Cancelled' && posting.data.verified_cancellation ? 'Cancelled' : posting.data?.state ?? '');}
   } catch(e){if(!cancelled)setError(e instanceof Error ? e.message : String((e as {message?:string}).message??'Approval could not be loaded'));}
   finally{if(!cancelled)setLoading(false);}
  }
  void load();return()=>{cancelled=true;};
 },[gateId,version,mode]);
 let resolvedPlant: PlantRow|undefined;
 let plantError=source.sourceError;
 if(source.data&&!plantError){try{resolvedPlant=resolveDmrApprovalPlant(source.data.rows,gateId,source.data.rowKey,source.data.path,source.data.plants,approval?.plant_id);}catch(e){plantError=e instanceof Error?e.message:'DMR plant could not be resolved.';}}
 if (workspace && resolvedPlant && !scopeHasPlant(workspace,resolvedPlant.id,'id')) { resolvedPlant=undefined; plantError='This DMR is outside the selected plant.'; }
 const resolvedId=resolvedPlant?.id;
 useEffect(()=>{
  let cancelled=false;setHierarchyReady(false);setHierarchyMissing(false);setHierarchyError('');
  if(!resolvedId||!receiptType){setHierarchyLoading(false);return;}
  setHierarchyLoading(true);
  supabase.from('approval_hierarchies').select('id,role_ids,approver_user_ids').eq('plant_id',resolvedId).eq('receipt_type',receiptType).maybeSingle().then(({data,error})=>{if(cancelled)return;const ready=!!data?.approver_user_ids?.length&&data.approver_user_ids.length===data.role_ids.length;setHierarchyReady(ready&&!error);setHierarchyMissing(!error&&!data);setHierarchyError(error?error.message:!data?'No approval hierarchy configured for this DMR plant and receipt type.':!ready?'Select an approver user for every level in Approval Hierarchy before starting a new approval round.':'');setHierarchyLoading(false);});
  return()=>{cancelled=true;};
 },[resolvedId,receiptType,version]);
 async function act(action: ApprovalAction) {
  if (actionLock.current || busy || loading || error || (workspace && !scopeHasPlant(workspace,resolvedId??'','id'))) return;
  if ((action === 'submit' && !controls.submit) || (action === 'resubmit' && !controls.resubmit) || ((action === 'approve' || action === 'reject') && !controls.decide)) return;
  if((action==='submit'||action==='resubmit')&&(source.loading||plantError||!resolvedPlant||!hierarchyReady||hierarchyLoading)) return;
  actionLock.current = true;
  setBusy(true);
  setActiveAction(action);
  try {await approvalAction(gateId,action,resolvedId,comment,approval??undefined);if(action==='approve'&&approval?.current_level===approval?.role_ids.length)setApprovedHere(true);setComment('');setVersion(v=>v+1);notifyReceiptUpdate();onChanged?.();toast.success(action==='approve'?'Approval recorded':action==='reject'?'Receipt rejected': 'Receipt submitted for approval');if(mode === 'submission') onClose();}
  catch(e){toast.error((e as {message?:string}).message??'Action failed');setVersion(v=>v+1);}
  finally{actionLock.current=false;setBusy(false);setActiveAction(null);}
 }
 const sourceRow=source.data&&!plantError&&resolvedPlant?findGrnGate(source.data.rows,gateId,source.data.rowKey):null;
 const roleName=(id:string)=>roles.find(r=>r.id===id)?.name??'Unavailable role';
 const controls=approvalControls(approval,user?.id,can('dmr'),can('approvals'),allowed,mode,grnState==='Cancelled');
 return <Dialog open onOpenChange={open=>!open&&!closeBlocked&&onClose()}><DialogContent onInteractOutside={event=>event.preventDefault()} onEscapeKeyDown={event=>event.preventDefault()} className="max-h-[85dvh] max-w-2xl overflow-auto"><DialogHeader><DialogTitle className="break-words pr-6">{mode === 'submission' ? 'Submit for approval' : 'Receipt approval'} — {gateId}</DialogTitle><div className="flex items-center gap-1"><DialogDescription>{approval ? `${approval.receipt_type} · ${plants.find(p=>p.id===approval.plant_id)?.code??'Plant'} · ${approval.status} · Round ${approval.round}` : 'Not submitted'}</DialogDescription><InfoIcon label="Approval status"><p>{approval?.status === 'Approved' ? 'Approved means all configured approval levels are complete. It does not by itself mean SAP posting succeeded; check SAP posting below for the actual outcome and Material Document.' : approval?.status === 'Pending' ? 'Pending means the request is waiting for the current approval level’s decision.' : approval?.status === 'Rejected' ? 'Rejected means an approver rejected the request. Review the reason before submitting again.' : 'Not submitted means this receipt has not been sent through the approval levels.'}</p><p>Round is the submission or resubmission cycle. Level is the configured approval step.</p></InfoIcon></div></DialogHeader>
 <Button variant="outline" aria-label={`Invoice attachments for ${gateId}`} disabled={busy} onClick={()=>setAttachmentsOpen(true)}><Paperclip aria-hidden="true" className="h-4 w-4"/>View attachments</Button>
 {attachmentsOpen&&<DmrAttachmentsDialog key={`attachments:${gateId}`} gateId={gateId} onClose={()=>setAttachmentsOpen(false)}/>}
 {busy&&<p role="status" aria-live="polite" className="flex items-center gap-2 text-sm"><Loader2 aria-hidden="true" className="h-4 w-4 motion-safe:animate-spin"/>{activeAction==='approve'?'Approving…':activeAction==='reject'?'Rejecting…':'Submitting for approval…'}</p>}
 {loading?<p role="status" className="flex items-center gap-2"><Loader2 aria-hidden="true" className="h-4 w-4 motion-safe:animate-spin"/>Loading approval…</p>:error?<div className="flex flex-wrap items-center gap-2"><MessageInfo summary="Approval could not be loaded"><p>{error}</p><p>Resolve the issue above, then retry. No approval decision or SAP posting was sent.</p></MessageInfo><Button variant="outline" onClick={()=>setVersion(v=>v+1)}>Retry</Button></div>:<>
 {approval ? <section aria-label="DMR approver list" className="space-y-3"><h3 className="font-semibold">Approvers</h3>{!approval.approver_user_ids&&<p className="text-sm text-muted-foreground">Role-based approval round</p>}<ol className="space-y-3">{approval.role_ids.map((id,i)=>{const current=approval.status==='Pending'&&i+1===approval.current_level;return <li key={`${id}:${i}`} aria-current={current?'step':undefined} className={`border-l-2 pl-3 text-sm ${current?'border-primary':'border-border'}`}><p className={current?'font-semibold text-primary':'font-medium'}>Level {i+1} · {roleName(id)} · {approvalLevelStatus(approval,i+1)}</p><p className="whitespace-pre-wrap break-words">{approverError||approverIdentityLabel(approvers,approval,i+1)}</p></li>;})}</ol>{approverError&&<Button variant="outline" onClick={()=>setVersion(v=>v+1)}>Retry approver names</Button>}</section>:can('dmr')&&<Select value={resolvedId??''} disabled><SelectTrigger aria-label="Approval plant"><SelectValue placeholder="DMR plant unavailable"/></SelectTrigger><SelectContent>{resolvedPlant&&<SelectItem value={resolvedPlant.id}>{resolvedPlant.code}{resolvedPlant.name!==resolvedPlant.code?` — ${resolvedPlant.name}`:''}</SelectItem>}</SelectContent></Select>}
 {(controls.submit||controls.resubmit)&&<><DmrPlantSourceStatus loading={source.loading||hierarchyLoading} error={plantError} refresh={()=>{source.refresh();setVersion(v=>v+1);}}/>{!hierarchyLoading&&hierarchyMissing&&resolvedPlant&&!plantError?<MissingApprovalHierarchyNotice key={`${gateId}:${resolvedId}:${receiptType}:${version}`} gateId={gateId} plantCode={resolvedPlant.code} receiptType={receiptType} row={sourceRow??null} approvalStatus={approval?.status}/>:hierarchyError&&<MessageInfo summary="Approval hierarchy unavailable"><p>{hierarchyError}</p><p>Ask an administrator to configure the approval levels for plant {resolvedPlant?.code} and receipt type {receiptType}, then reopen this request.</p></MessageInfo>}{!receiptType&&<MessageInfo summary="Receipt type needs updating."><p><strong>Why submission is blocked:</strong> Receipt {gateId} exists in SAP, but its receipt type has not been registered in this app.</p><p><strong>What to do:</strong> Ask an administrator to open All DMR, click “Update Unknown to DMR”, review the receipt list, and click “Confirm DMR update”. Then reopen this request and submit it for approval.</p><p><strong>Do not create the DMR again.</strong> Changing the plant or retrying plants will not fix this issue.</p></MessageInfo>}{!source.loading&&!source.sourceError&&!plantError&&!resolvedPlant&&<p role="alert" className="text-sm text-destructive">DMR plant unavailable.</p>}</>}
 {(controls.submit || controls.decide || controls.resubmit)&&<Textarea aria-label="Approval comment" placeholder="Comment / rejection reason" maxLength={2000} value={comment} onChange={e=>setComment(e.target.value)} disabled={busy}/>}
 <div className="flex flex-wrap gap-2">
 {controls.submit&&<Button variant="success" disabled={busy||source.loading||!!plantError||!resolvedId||!hierarchyReady||hierarchyLoading} onClick={()=>void act('submit')}>Submit for approval</Button>}
 {controls.decide&&<><Button variant="success" aria-busy={activeAction==='approve'} disabled={busy} onClick={()=>void act('approve')}>{activeAction==='approve'&&<Loader2 aria-hidden="true" className="h-4 w-4 motion-safe:animate-spin"/>}{activeAction==='approve'?'Approving…':'Approve'}</Button><Button variant="destructiveOutline" disabled={busy||!comment.trim()} onClick={()=>void act('reject')}>Reject</Button></>}
 {controls.resubmit&&<Button variant="success" disabled={busy||source.loading||!!plantError||!resolvedId||!hierarchyReady||hierarchyLoading} onClick={()=>void act('resubmit')}>{grnState==='Cancelled' ? 'Submit again for approval' : 'Resubmit'}</Button>}
 {mode === 'submission' && grnState === 'Posted' && <GrnCancellationButton gateId={gateId} disabled={busy} onVerified={()=>setVersion(v=>v+1)}/>}
 </div>
 </>}
 {(mode === 'full' || approval?.status === 'Approved') && postingGate === gateId && (!workspace || (approval ? rowInScope(approval,workspace) : scopeHasPlant(workspace,resolvedId??'','id'))) && <ReceiptPostingPanel key={gateId} gateId={gateId} approval={approval} receiptType={receiptType} readOnly={mode === 'submission'} autoStart={approvedHere} onInteractionStateChange={onPostingInteractionChange}/>}
 <div className="flex justify-end"><Button variant="outline" disabled={closeBlocked} onClick={onClose}>Close approval</Button></div>
 </DialogContent></Dialog>;
}
