import { useEffect, useState } from 'react';
import { Button } from '@/components/ui/button';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/lib/auth';
import type { PlantRow, RoleRow } from '@/lib/rbac';
import { toast } from 'sonner';
import { ArrowUp, ArrowDown, Plus, Trash2, RefreshCw } from 'lucide-react';
import { useDmrPlants } from '@/hooks/useDmrPlants';
import { dmrPlantOptions } from '@/lib/dmrPlants';
import { DmrPlantSourceStatus } from '@/components/DmrPlantSourceStatus';
import { MessageInfo } from '@/components/MessageInfo';
import { loadApprovalPostingConfigs, saveApprovalPostingConfigs } from '@/lib/approvalPostingConfig';
import type { ApprovalPostingConfig } from '@/lib/approvalSapPosting';
import { receiptPostingTargetOptions } from '@/lib/receiptPostingTarget';
import { confirmAction } from '@/lib/alerts';
import { loadPlantApprovalPeople, type PlantApprovalPeople } from '@/lib/approvalPeople';
import { approvalUserChoices, assignmentValue, assignmentsFromSnapshot, canSaveApprovalAssignments, type ApprovalAssignment } from '@/lib/approvalAssignments';
export function ApprovalHierarchyTab({plants,roles}:{plants:PlantRow[];roles:RoleRow[]}) {
 const {can}=useAuth();
 const source=useDmrPlants();
 const [existingPlantIds,setExistingPlantIds]=useState<string[]>([]);
 useEffect(()=>{let cancelled=false;supabase.from('approval_hierarchies').select('plant_id').then(({data,error})=>{if(!cancelled&&!error)setExistingPlantIds((data??[]).map(x=>x.plant_id));});return()=>{cancelled=true;};},[]);
 const options=source.sourceError?[]:dmrPlantOptions(source.data?.codes??[],source.data?.plants??plants,existingPlantIds);
 const [plant,setPlant]=useState('');const [type,setType]=useState('DMR');const [steps,setSteps]=useState<ApprovalAssignment[]>([]);
 const [postingRows,setPostingRows]=useState<ApprovalPostingConfig[]>([]);
 const [people,setPeople]=useState<PlantApprovalPeople[]>([]);
 const [peopleLoading,setPeopleLoading]=useState(false);
 const [peopleError,setPeopleError]=useState('');
 const [peopleVersion,setPeopleVersion]=useState(0);
 useEffect(()=>{
  let cancelled=false;setPeople([]);setPeopleError('');setPeopleLoading(!!plant);
  if(!plant)return;
  loadPlantApprovalPeople(plant).then(data=>{if(!cancelled)setPeople(data);}).catch(()=>{if(!cancelled)setPeopleError('Approver details unavailable');}).finally(()=>{if(!cancelled)setPeopleLoading(false);});
  return()=>{cancelled=true;};
 },[plant,roles,peopleVersion]);
 const [loading,setLoading]=useState(false);const [busy,setBusy]=useState(false);const [error,setError]=useState('');
 useEffect(()=>{let cancelled=false;setSteps([]);setError('');if(!plant)return;setLoading(true);
 setPostingRows([]);
 Promise.all([supabase.from('approval_hierarchies').select('role_ids,approver_user_ids').eq('plant_id',plant).eq('receipt_type',type).maybeSingle(),loadApprovalPostingConfigs(plant,type)]).then(([{data,error},rows])=>{if(cancelled)return;if(error)setError(error.message);else {setSteps(assignmentsFromSnapshot(data?.role_ids??[],data?.approver_user_ids??null));setPostingRows(rows);}setLoading(false);}).catch(e=>{if(!cancelled){setError(e.message??'Could not load posting settings');setLoading(false);}});
 return()=>{cancelled=true;};},[plant,type]);
 async function save(){if(!can('approval_hierarchies','edit')||peopleLoading||peopleError||!canSaveApprovalAssignments(steps,choices))return;setBusy(true);try{const {error}=await supabase.rpc('save_approval_hierarchy',{_plant:plant,_type:type,_roles:steps.map(x=>x.roleId),_users:steps.map(x=>x.userId)});if(error)throw error;toast.success('Approval hierarchy saved');}catch(e){toast.error((e as {message?:string}).message??'Could not save hierarchy');}finally{setBusy(false);}}
 async function savePosting(){if(!can('approval_hierarchies','edit'))return;setBusy(true);try{await saveApprovalPostingConfigs(plant,type,postingRows);toast.success('Posting settings saved');}catch(e){toast.error((e as {message?:string}).message??'Could not save posting settings');}finally{setBusy(false);}}
 function move(i:number,offset:number){setSteps(old=>{const next=[...old];const a=next[i];const b=next[i+offset];if(a===undefined||b===undefined)return old;next[i]=b;next[i+offset]=a;return next;});}
 async function removeLevel(i:number){setBusy(true);try{if(await confirmAction('Are you sure you want to delete this level?',`Level ${i+1} will be removed from this form. Save hierarchy to apply the change.`,'Yes, delete','danger'))setSteps(old=>old.filter((_,j)=>j!==i));}finally{setBusy(false);}}
 async function removePostingRow(i:number){setBusy(true);try{if(await confirmAction('Are you sure you want to delete this posting row?',`${postingRows[i]?.posting_kind ?? 'This row'} will be removed from this form. Save posting settings to apply the change.`,'Yes, delete','danger'))setPostingRows(old=>old.filter((_,j)=>j!==i));}finally{setBusy(false);}}
 const choices=approvalUserChoices(roles,people);
 const locked=loading||busy||source.loading||!!source.sourceError||!options.some(p=>p.id===plant&&!p.disabled)||!can('approval_hierarchies','edit');
 return <div className="max-w-3xl space-y-4"><DmrPlantSourceStatus loading={source.loading} error={source.sourceError} refresh={source.refresh} allowSync/><div className="flex flex-wrap gap-3"><Select value={plant} onValueChange={setPlant} disabled={busy||source.loading||!!source.sourceError}><SelectTrigger aria-label="Hierarchy plant" className="w-64 max-w-full"><SelectValue placeholder="Select plant"/></SelectTrigger><SelectContent>{options.map(p=><SelectItem key={p.value} value={p.value} disabled={p.disabled&&!p.historical}>{p.label}</SelectItem>)}</SelectContent></Select><Select value={type} onValueChange={setType} disabled={busy}><SelectTrigger aria-label="Hierarchy receipt type" className="w-32"><SelectValue/></SelectTrigger><SelectContent>{['DMR','DSR','DER'].map(t=><SelectItem key={t} value={t}>{t}</SelectItem>)}</SelectContent></Select></div>
 {plant&&<div className="flex flex-wrap items-center gap-2">{peopleError&&<p role="alert" className="text-sm text-destructive">{peopleError}</p>}<Button size="icon" variant="outline" title="Refresh approver details" aria-label="Refresh approver details" disabled={peopleLoading||busy} onClick={()=>setPeopleVersion(v=>v+1)}><RefreshCw className="h-4 w-4"/></Button></div>}
 {loading?<p role="status">Loading hierarchy…</p>:error?<p role="alert">{error}</p>:<ol className="space-y-4">{steps.map((step,i)=>{
  const selected=choices.find(x=>x.roleId===step.roleId&&x.userId===step.userId);
  const value=step.roleId?assignmentValue(step):undefined;
  return <li key={i} className="space-y-2"><div className="flex flex-wrap items-center gap-2"><span className="w-16 text-sm">Level {i+1}</span>
   <Select value={value} onValueChange={v=>{const choice=choices.find(x=>x.value===v);if(choice&&!steps.some((x,j)=>j!==i&&x.userId===choice.userId))setSteps(old=>old.map((x,j)=>j===i?{roleId:choice.roleId,userId:choice.userId}:x));}} disabled={locked||peopleLoading||!!peopleError}>
    <SelectTrigger aria-label={`Level ${i+1} approver user`} className="h-auto min-h-10 w-80 max-w-full [&>span]:!line-clamp-none [&>span]:min-w-0 [&>span]:break-words [&>span]:whitespace-normal [&>span]:text-left"><SelectValue placeholder="Select approver user"/></SelectTrigger>
    <SelectContent className="w-96 max-w-[calc(100vw-2rem)]">{choices.map(choice=><SelectItem key={choice.value} value={choice.value} disabled={steps.some((x,j)=>j!==i&&x.userId===choice.userId)} className="max-w-full whitespace-normal"><span className="block break-words">{choice.sapUserId||'User ID unavailable'} · {choice.name||'Name unavailable'} · {choice.roleName}</span></SelectItem>)}
     {value&&!selected&&<SelectItem value={value} disabled>{step.userId?'Selected approver unavailable':'Select approver user'}</SelectItem>}
    </SelectContent>
   </Select>
   <Button size="icon" variant="outline" title="Move up" aria-label={`Move level ${i+1} up`} disabled={locked||i===0} onClick={()=>move(i,-1)}><ArrowUp/></Button><Button size="icon" variant="outline" title="Move down" aria-label={`Move level ${i+1} down`} disabled={locked||i===steps.length-1} onClick={()=>move(i,1)}><ArrowDown/></Button><Button size="icon" variant="destructiveOutline" title="Remove level" aria-label={`Remove level ${i+1}`} disabled={locked} onClick={()=>void removeLevel(i)}><Trash2/></Button>
  </div><div aria-label={`Level ${i+1} approver details`} className="space-y-1 text-sm">
   {peopleLoading?<p role="status" className="text-muted-foreground">Loading approver details…</p>:peopleError?<p className="text-destructive">{peopleError}</p>:selected?<p className="break-words text-muted-foreground"><span className="font-medium text-foreground">Role:</span> {selected.roleName} · <span className="font-medium text-foreground">User ID:</span> {selected.sapUserId||'Unavailable'} · <span className="font-medium text-foreground">Name:</span> {selected.name||'Unavailable'}</p>:<p className="break-words text-destructive">{step.userId?'Selected approver is no longer eligible. Select an available user before saving.':choices.length?'Select an approver user for this level.':'No eligible approver assigned to this plant.'}</p>}
  </div></li>;
 })}</ol>}
 <div className="flex flex-wrap gap-2"><Button variant="outline" disabled={locked||!plant||steps.length>=20||!!error} onClick={()=>setSteps(old=>[...old,{roleId:'',userId:''}])}><Plus/>Add level</Button><Button variant="success" disabled={locked||!plant||peopleLoading||!!peopleError||!canSaveApprovalAssignments(steps,choices)||!!error} onClick={()=>void save()}>Save hierarchy</Button></div>
 <section className="space-y-3 border-t pt-4"><h3 className="font-semibold">SAP posting</h3>
 <MessageInfo summary="Manual posting remains available with Automatic after approval." destructive={false}>
 <p>Without submitting for approval, users with posting permission can post DMR through Create GRN and DSR through Service Entry.</p>
 <p>Choose Automatic after approval to post submitted receipts after their final approval. Choose Manual to leave approved receipts for manual posting.</p>
 <p>Automatic after approval supports both routes; no separate manual target is needed. SAP status, permissions and duplicate-posting checks still apply.</p>
 </MessageInfo><div className="flex flex-wrap gap-3">
 {postingRows.map((row,i)=><div key={i} className="flex w-full flex-wrap items-end gap-3">
 <div className="space-y-1"><label htmlFor={`posting-target-${i}`} className="text-xs text-muted-foreground">Posting target</label><Select value={row.posting_kind} onValueChange={kind=>setPostingRows(old=>old.map((x,j)=>j===i?{...x,posting_kind:kind}:x))} disabled={locked||!plant}><SelectTrigger id={`posting-target-${i}`} aria-label={`Posting target row ${i+1}`} className="w-56 max-w-full"><SelectValue/></SelectTrigger><SelectContent>{receiptPostingTargetOptions(type).map(kind=><SelectItem key={kind} value={kind} disabled={postingRows.some((x,j)=>j!==i&&x.posting_kind===kind)}>{kind}</SelectItem>)}</SelectContent></Select></div>
 <div className="space-y-1"><label htmlFor={`posting-mode-${i}`} className="text-xs text-muted-foreground">Posting mode</label><Select value={row.posting_mode} onValueChange={mode=>setPostingRows(old=>old.map((x,j)=>j===i?{...x,posting_mode:mode}:x))} disabled={locked||!plant}><SelectTrigger id={`posting-mode-${i}`} aria-label={`${row.posting_kind} posting mode`} className="w-56 max-w-full"><SelectValue/></SelectTrigger><SelectContent><SelectItem value="Manual">Manual</SelectItem><SelectItem value="Automatic">Automatic after approval</SelectItem></SelectContent></Select></div>
 <Button size="icon" variant="destructiveOutline" title={`Remove ${row.posting_kind}`} aria-label={`Remove ${row.posting_kind}`} disabled={locked||!plant} onClick={()=>void removePostingRow(i)}><Trash2/></Button></div>)}
 <Button variant="outline" disabled={locked||!plant||postingRows.length>=receiptPostingTargetOptions(type).length} onClick={()=>{const kind=receiptPostingTargetOptions(type).find(kind=>!postingRows.some(x=>x.posting_kind===kind));if(kind)setPostingRows(old=>[...old,{posting_kind:kind,posting_mode:'Manual'}]);}}><Plus/>Add row</Button>
 <Button variant="success" disabled={locked||!plant||!!error} onClick={()=>void savePosting()}>Save posting settings</Button></div></section></div>;
}
