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
export function ReceiptApprovalPanel({ gateId, onClose, onChanged, mode = 'full' }: { gateId: string; onClose: () => void; onChanged?: () => void; mode?: ApprovalPanelMode }) {
 const { user, can } = useAuth();
 const [approval,setApproval] = useState<Approval|null>(null);
 const [plants,setPlants] = useState<PlantRow[]>([]);
 const [roles,setRoles] = useState<RoleRow[]>([]);
 const [events,setEvents] = useState<Tables<'approval_decisions'>[]>([]);
 const [plant,setPlant] = useState('');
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
  setLoading(true);setError('');setAllowed(false);
  async function load() {
   try {
    const [result,p,r,posting] = await Promise.all([supabase.from('receipt_approvals').select('*').eq('gate_id',gateId).maybeSingle(),fetchPlants(),fetchRoles(),supabase.from('receipt_postings').select('state,verified_cancellation').eq('gate_id',gateId).eq('kind','GRN').maybeSingle()]);
    if(result.error) throw result.error;
    const a=result.data;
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
    if(!cancelled){setApproval(a);setPlants(p.filter(x=>x.status==='active'));setRoles(r);setEvents(history);setAllowed(eligible);setGrnState(posting.error ? '' : posting.data?.state === 'Cancelled' && posting.data.verified_cancellation ? 'Cancelled' : posting.data?.state ?? '');}
   } catch(e){if(!cancelled)setError(e instanceof Error ? e.message : String((e as {message?:string}).message??'Approval could not be loaded'));}
   finally{if(!cancelled)setLoading(false);}
  }
  void load();return()=>{cancelled=true;};
 },[gateId,version,mode]);
 async function act(action: ApprovalAction) {
  if (busy || loading || error) return;
  if ((action === 'submit' && !controls.submit) || (action === 'resubmit' && !controls.resubmit) || ((action === 'approve' || action === 'reject') && !controls.decide)) return;
  setBusy(true);
  try {await approvalAction(gateId,action,plant||undefined,comment,approval??undefined);setComment('');setVersion(v=>v+1);notifyReceiptUpdate();onChanged?.();toast.success(action==='approve'?'Approval recorded':action==='reject'?'Receipt rejected': 'Receipt submitted for approval');if(mode === 'submission') onClose();}
  catch(e){toast.error((e as {message?:string}).message??'Action failed');setVersion(v=>v+1);}
  finally{setBusy(false);}
 }
 const roleName=(id:string)=>roles.find(r=>r.id===id)?.name??'Unavailable role';
 const controls=approvalControls(approval,user?.id,can('dmr'),can('approvals'),allowed,mode,grnState==='Cancelled');
 return <Dialog open onOpenChange={open=>!open&&!busy&&onClose()}><DialogContent className="max-h-[85dvh] max-w-2xl overflow-auto"><DialogHeader><DialogTitle className="break-words pr-6">{mode === 'submission' ? 'Submit for approval' : 'Receipt approval'} — {gateId}</DialogTitle><DialogDescription>{approval ? `${approval.receipt_type} · ${plants.find(p=>p.id===approval.plant_id)?.code??'Plant'} · ${approval.status} · Round ${approval.round}` : 'Not submitted'}</DialogDescription></DialogHeader>
 {loading?<p role="status">Loading approval…</p>:error?<div role="alert">{error}<Button variant="outline" onClick={()=>setVersion(v=>v+1)}>Retry</Button></div>:<>
 {approval ? <ol className="space-y-2">{approval.role_ids.map((id,i)=><li key={id} className="text-sm">{i+1}. {roleName(id)} {approval.status==='Pending'&&i+1===approval.current_level?'— Awaiting decision':''}</li>)}</ol>:can('dmr')&&<Select value={plant} onValueChange={setPlant}><SelectTrigger aria-label="Approval plant"><SelectValue placeholder="Select plant"/></SelectTrigger><SelectContent>{plants.map(p=><SelectItem key={p.id} value={p.id}>{p.code} — {p.name}</SelectItem>)}</SelectContent></Select>}
 {(controls.submit || controls.decide || controls.resubmit)&&<Textarea aria-label="Approval comment" placeholder="Comment / rejection reason" maxLength={2000} value={comment} onChange={e=>setComment(e.target.value)} disabled={busy}/>}
 <div className="flex flex-wrap gap-2">
 {controls.submit&&<Button variant="success" disabled={busy||!plant} onClick={()=>void act('submit')}>Submit for approval</Button>}
 {controls.decide&&<><Button variant="success" disabled={busy} onClick={()=>void act('approve')}>Approve</Button><Button variant="destructiveOutline" disabled={busy||!comment.trim()} onClick={()=>void act('reject')}>Reject</Button></>}
 {controls.resubmit&&<Button variant="success" disabled={busy} onClick={()=>void act('resubmit')}>{grnState==='Cancelled' ? 'Submit again for approval' : 'Resubmit'}</Button>}
 {mode === 'submission' && grnState === 'Posted' && <GrnCancellationButton gateId={gateId} disabled={busy} onVerified={()=>setVersion(v=>v+1)}/>}
 </div>
 <h3 className="font-semibold">Decision history</h3>
 {!events.length?<p className="text-sm text-muted-foreground">No decisions recorded.</p>:<ol className="space-y-3">{events.map(e=><li key={e.id} className="border-l-2 border-primary pl-3"><p className="font-medium capitalize">{e.action} · Level {e.level} · Round {e.round}</p><p className="break-all text-xs text-muted-foreground">{new Date(e.created_at).toLocaleString()} · User {e.user_id}</p>{e.comment&&<p className="whitespace-pre-wrap break-words text-sm">{e.comment}</p>}</li>)}</ol>}
 </>}
 {mode === 'full' && <ReceiptPostingPanel gateId={gateId} approval={approval}/>}
 </DialogContent></Dialog>;
}
