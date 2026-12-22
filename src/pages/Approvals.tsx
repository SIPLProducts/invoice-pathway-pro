import { useBrandLoading } from "@/hooks/useBrandLoading";
import { scopeHasPlant, rowInScope, useUserScope } from '@/lib/userScope';
import { useCallback, useEffect, useState } from 'react';
import { PageHeader } from '@/components/PageHeader';
import { Button } from '@/components/ui/button';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { DmrAttachmentsDialog } from '@/components/DmrAttachmentsDialog';
import { ReceiptApprovalPanel } from '@/components/ReceiptApprovalPanel';
import { loadApprovals, receiptActorAllowed, type Approval } from '@/lib/receiptApprovals';
import { fetchPlants, fetchRoles, type PlantRow, type RoleRow } from '@/lib/rbac';
import { useAuth } from '@/lib/auth';
import { loadReceiptApprovers, approverIdentityLabel, type ReceiptApprovers } from '@/lib/receiptApprovers';
import { RefreshCw, MessageSquare, Eye, Paperclip } from 'lucide-react';
import { useSearchParams } from 'react-router-dom';
import { useReceiptUpdates } from '@/lib/receiptUpdates';
import { useDmrPlants } from '@/hooks/useDmrPlants';
import { dmrPlantOptions } from '@/lib/dmrPlants';
import { DmrPlantSourceStatus } from '@/components/DmrPlantSourceStatus';
import { ApproverMatrixDialog } from '@/components/ApproverMatrixDialog';
import { ApprovalCommentsDialog } from '@/components/ApprovalCommentsDialog';
import { ApprovalReceiptViewDialog } from '@/components/ApprovalReceiptViewDialog';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip';
export default function Approvals() {
 const {user}=useAuth();
 const workspace=useUserScope();
 const source=useDmrPlants();
 const [params,setParams]=useSearchParams();
 const selectedGate=params.get("gate")?.trim() || null;
 const [rows,setRows]=useState<Approval[]>([]);const [plants,setPlants]=useState<PlantRow[]>([]);const [roles,setRoles]=useState<RoleRow[]>([]);
 const [eligible,setEligible]=useState<Set<string>>(new Set());
 const [approvers,setApprovers]=useState<ReceiptApprovers[]>([]);
 const [matrixGate,setMatrixGate]=useState<string|null>(null);
 const [commentsGate,setCommentsGate]=useState<string|null>(null);
 const [attachmentGate,setAttachmentGate]=useState<string|null>(null);
 const [viewReceipt,setViewReceipt]=useState<Approval|null>(null);
 const [loading,setLoading]=useState(true);const [error,setError]=useState('');const [gate,setGate]=useState<string|null>(selectedGate);
 useBrandLoading(loading || source.loading, "Loading approvals…");
 const [status,setStatus]=useState(selectedGate?'All':'Pending');const [type,setType]=useState('All');const [plant,setPlant]=useState('All');const [scope,setScope]=useState('All');const [search,setSearch]=useState(selectedGate??'');
 const load=useCallback(async()=>{setLoading(true);setError('');try{
  const [a,p,r]=await Promise.all([loadApprovals(),fetchPlants(),fetchRoles()]);
  const [allowed,identities]=await Promise.all([
   Promise.all(a.filter(x=>x.status==='Pending').map(async x=>await receiptActorAllowed(x.gate_id,x.current_level)?x.gate_id:'')),
   loadReceiptApprovers(a.map(x=>x.gate_id)),
  ]);
  setRows(a);setPlants(p);setRoles(r);setApprovers(identities);setEligible(new Set(allowed.filter(Boolean)));
 }catch(e){setError((e as {message?:string}).message??'Approvals could not be loaded');}finally{setLoading(false);}},[]);
 useEffect(()=>{void load();},[load]);
 useReceiptUpdates(()=>void load());
 useEffect(()=>{ if(selectedGate){setGate(selectedGate);setSearch(selectedGate);setStatus("All");setScope("All");setPlant("All");setType("All");} },[selectedGate]);
 const filtered=rows.filter(x=>rowInScope(x,workspace)&&(status==='All'||x.status===status)&&(type==='All'||x.receipt_type===type)&&(plant==='All'||x.plant_id===plant)&&x.gate_id.toLowerCase().includes(search.toLowerCase())&&(scope==='All'||(scope==='Mine'?x.submitted_by===user?.id:x.status==='Pending'&&eligible.has(x.gate_id))));
 const plantOptions=dmrPlantOptions(source.sourceError?[]:source.data?.codes??[],source.data?.plants??plants,rows.map(x=>x.plant_id)).filter(p=>!workspace||(!!p.id&&scopeHasPlant(workspace,p.id,'id')));
 return <><PageHeader title="Approvals Inbox" actions={<Button variant="outline" disabled={loading} onClick={()=>{void load();source.refresh();}}><RefreshCw className="h-4 w-4"/>Refresh</Button>}/>
 <DmrPlantSourceStatus loading={source.loading} error={source.sourceError} refresh={source.refresh}/>
 <div className="mb-5 flex flex-wrap gap-3"><Input aria-label="Search approval receipts" placeholder="DMR No" value={search} onChange={e=>setSearch(e.target.value)} className="w-48"/>
 <Select value={scope} onValueChange={setScope}><SelectTrigger aria-label="Approval scope" className="w-48"><SelectValue/></SelectTrigger><SelectContent>{[['All','All requests'],['Action','Awaiting my decision'],['Mine','My submissions']].map(([v,label])=><SelectItem key={v} value={v}>{label}</SelectItem>)}</SelectContent></Select>
 <Select value={status} onValueChange={setStatus}><SelectTrigger aria-label="Approval status" className="w-40"><SelectValue/></SelectTrigger><SelectContent>{['All','Pending','Approved','Rejected'].map(v=><SelectItem key={v} value={v}>{v==='All'?'All statuses':v}</SelectItem>)}</SelectContent></Select>
 <Select value={type} onValueChange={setType}><SelectTrigger aria-label="Approval receipt type" className="w-32"><SelectValue/></SelectTrigger><SelectContent>{['All','DMR','DSR','DER'].map(v=><SelectItem key={v} value={v}>{v==='All'?'All types':v}</SelectItem>)}</SelectContent></Select>
 <Select value={plant} onValueChange={setPlant}><SelectTrigger aria-label="Approval plant filter" className="w-48"><SelectValue/></SelectTrigger><SelectContent><SelectItem value="All">All plants</SelectItem>{plantOptions.map(p=><SelectItem key={p.value} value={p.value} disabled={!p.id}>{p.label}</SelectItem>)}</SelectContent></Select></div>
 {loading?<p role="status">Loading approvals…</p>:error?<p role="alert">{error}</p>:!filtered.length?<p className="py-8 text-muted-foreground">No matching approval requests.</p>:<div className="space-y-3">{filtered.map(x=><article key={x.id} className="flex flex-wrap items-center justify-between gap-4 rounded-md border bg-card p-4"><div className="min-w-0 flex-1 basis-64"><div className="break-all font-semibold">{x.gate_id} <Badge variant="outline">{x.receipt_type}</Badge> <Badge variant="outline">{x.status}</Badge></div><p className="text-sm text-muted-foreground">{plants.find(p=>p.id===x.plant_id)?.code??'Plant'} · Level {x.current_level}/{x.role_ids.length} · {roles.find(r=>r.id===x.role_ids[x.current_level-1])?.name??'Unavailable role'} · Round {x.round}</p><p className="break-words text-sm">{approverIdentityLabel(approvers,x)}{!x.approver_user_ids&&<span className="text-muted-foreground"> · Role-based approval round</span>}</p></div><div className="flex max-w-full flex-wrap items-center gap-2"><Button variant="outline" aria-label={`Approver matrix for ${x.gate_id}`} onClick={()=>setMatrixGate(x.gate_id)}>Approver matrix</Button><Tooltip><TooltipTrigger asChild><Button variant="outline" size="icon" aria-label={`Approval comments for ${x.gate_id}`} onClick={()=>setCommentsGate(x.gate_id)}><MessageSquare aria-hidden="true" className="h-4 w-4"/></Button></TooltipTrigger><TooltipContent>Approval comments</TooltipContent></Tooltip><Tooltip><TooltipTrigger asChild><Button variant="outline" size="icon" aria-label={`View receipt ${x.gate_id}`} onClick={()=>setViewReceipt(x)}><Eye aria-hidden="true" className="h-4 w-4"/></Button></TooltipTrigger><TooltipContent>View receipt</TooltipContent></Tooltip><Tooltip><TooltipTrigger asChild><Button variant="outline" size="icon" aria-label={`Invoice attachments for ${x.gate_id}`} onClick={()=>setAttachmentGate(x.gate_id)}><Paperclip aria-hidden="true" className="h-4 w-4"/></Button></TooltipTrigger><TooltipContent>Invoice attachments</TooltipContent></Tooltip><Button variant="outline" onClick={()=>setGate(x.gate_id)}>Review</Button></div></article>)}</div>}
 {attachmentGate&&<DmrAttachmentsDialog key={attachmentGate} gateId={attachmentGate} onClose={()=>setAttachmentGate(null)}/>}
 {viewReceipt&&<ApprovalReceiptViewDialog key={viewReceipt.gate_id} gateId={viewReceipt.gate_id} receiptType={viewReceipt.receipt_type} onClose={()=>setViewReceipt(null)}/>}
 {matrixGate&&<ApproverMatrixDialog gateId={matrixGate} onClose={()=>setMatrixGate(null)}/>}
 {commentsGate&&<ApprovalCommentsDialog gateId={commentsGate} onClose={()=>setCommentsGate(null)}/>}
 {gate&&<ReceiptApprovalPanel gateId={gate} onClose={()=>{setGate(null);setParams(previous=>{const next=new URLSearchParams(previous);next.delete("gate");return next;},{replace:true});}} onChanged={()=>void load()}/>}</>;
}