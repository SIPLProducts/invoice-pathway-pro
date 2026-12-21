import { useEffect, useRef, useState } from 'react';
import { useBrandLoading } from '@/hooks/useBrandLoading';
import { notifyReceiptUpdate } from '@/lib/receiptUpdates';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/lib/auth';
import type { PlantRow, RoleRow } from '@/lib/rbac';
import { toast } from 'sonner';
import { ArrowUp, ArrowDown, Plus, Trash2, RefreshCw } from 'lucide-react';
import { useDmrPlants } from '@/hooks/useDmrPlants';
import { adminPlantOptions } from '@/lib/dmrPlants';
import { DmrPlantSourceStatus } from '@/components/DmrPlantSourceStatus';
import { MessageInfo } from '@/components/MessageInfo';
import { loadApprovalPostingConfigs, saveApprovalPostingConfigs, postingRouteChoices, setPostingRoute } from '@/lib/approvalPostingConfig';
import type { ApprovalPostingConfig } from '@/lib/approvalSapPosting';
import { receiptPostingTargetOptions } from '@/lib/receiptPostingTarget';
import { confirmAction } from '@/lib/alerts';
import { loadPlantApprovalPeople, type PlantApprovalPeople } from '@/lib/approvalPeople';
import { approvalUserChoices, assignmentValue, assignmentsFromSnapshot, canSaveApprovalAssignments, type ApprovalAssignment } from '@/lib/approvalAssignments';
export function ApprovalHierarchyTab({plants,roles,plantsLoading=false,plantsError=''}:{plants:PlantRow[];roles:RoleRow[];plantsLoading?:boolean;plantsError?:string}) {
 const {can}=useAuth();
 const source=useDmrPlants();
 const [existingPlantIds,setExistingPlantIds]=useState<string[]>([]);
 useEffect(()=>{let cancelled=false;supabase.from('approval_hierarchies').select('plant_id').then(({data,error})=>{if(!cancelled&&!error)setExistingPlantIds((data??[]).map(x=>x.plant_id));});return()=>{cancelled=true;};},[]);
 const options=adminPlantOptions(source.sourceError?[]:source.data?.codes??[],plants,existingPlantIds);
 const [plant,setPlant]=useState('');const [type,setType]=useState('DMR');const [steps,setSteps]=useState<ApprovalAssignment[]>([]);
 const [savedHierarchy,setSavedHierarchy]=useState(false);
 const [hierarchyVersion,setHierarchyVersion]=useState(0);
 const deleteLock=useRef(false);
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
 useBrandLoading(busy, 'Updating approval configuration…', 10);
 useEffect(()=>{let cancelled=false;setSteps([]);setSavedHierarchy(false);setError('');setLoading(false);if(!plant)return;setLoading(true);
 setPostingRows([]);
 Promise.all([supabase.from('approval_hierarchies').select('role_ids,approver_user_ids').eq('plant_id',plant).eq('receipt_type',type).maybeSingle(),loadApprovalPostingConfigs(plant,type)]).then(([{data,error},rows])=>{if(cancelled)return;if(error)setError(error.message);else {setSavedHierarchy(!!data);setSteps(assignmentsFromSnapshot(data?.role_ids??[],data?.approver_user_ids??null));setPostingRows(receiptPostingTargetOptions(type).map(kind=>{const row=rows.find(row=>row.posting_kind===kind)??{posting_kind:kind,posting_mode:'Manual'};return {...row,...postingRouteChoices(row)};}));}setLoading(false);}).catch(e=>{if(!cancelled){setError(e.message??'Could not load posting settings');setLoading(false);}});
 return()=>{cancelled=true;};},[plant,type,hierarchyVersion]);
 async function save(){if(!can('approval_hierarchies','edit')||peopleLoading||peopleError||!canSaveApprovalAssignments(steps,choices))return;setBusy(true);try{const {error}=await supabase.rpc('save_approval_hierarchy',{_plant:plant,_type:type,_roles:steps.map(x=>x.roleId),_users:steps.map(x=>x.userId)});if(error)throw error;setSavedHierarchy(true);setExistingPlantIds(old=>old.includes(plant)?old:[...old,plant]);notifyReceiptUpdate();toast.success('Approval hierarchy saved');}catch(e){toast.error((e as {message?:string}).message??'Could not save hierarchy');}finally{setBusy(false);}}
 async function deleteHierarchy(){
  if(deleteLock.current||locked||!savedHierarchy)return;
  deleteLock.current=true;setBusy(true);
  try{
   const code=options.find(option=>option.id===plant)?.code??plants.find(p=>p.id===plant)?.code??plant;
   if(!(await confirmAction('Delete approval hierarchy?',`Plant ${code} · ${type}. This removes the saved approval levels and SAP posting settings. Future unsubmitted receipts can use manual posting. Existing receipt history is preserved. Pending approvals or unconfirmed SAP attempts must be resolved first.`,'Yes, delete hierarchy','danger')))return;
   const {error}=await supabase.rpc('delete_approval_hierarchy',{_plant:plant,_type:type});if(error)throw error;
   setSteps([]);setSavedHierarchy(false);setPostingRows([]);setHierarchyVersion(value=>value+1);notifyReceiptUpdate();toast.success('Approval hierarchy deleted');
  }catch(e){toast.error((e as {message?:string}).message??'Could not delete hierarchy');}
  finally{deleteLock.current=false;setBusy(false);}
 }
 async function savePosting(){if(!can('approval_hierarchies','edit'))return;setBusy(true);try{await saveApprovalPostingConfigs(plant,type,postingRows);toast.success('Posting settings saved');}catch(e){toast.error((e as {message?:string}).message??'Could not save posting settings');}finally{setBusy(false);}}
 function move(i:number,offset:number){setSteps(old=>{const next=[...old];const a=next[i];const b=next[i+offset];if(a===undefined||b===undefined)return old;next[i]=b;next[i+offset]=a;return next;});}
 async function removeLevel(i:number){setBusy(true);try{if(await confirmAction('Are you sure you want to delete this level?',`Level ${i+1} will be removed from this form. Save hierarchy to apply the change.`,'Yes, delete','danger'))setSteps(old=>old.filter((_,j)=>j!==i));}finally{setBusy(false);}}
 const postingSelectionError=postingRows.some(row=>{const choices=postingRouteChoices(row);return !choices.manual_enabled&&!choices.automatic_enabled;});
 const choices=approvalUserChoices(roles,people);
 const locked=loading||busy||plantsLoading||!!plantsError||!options.some(p=>p.id===plant&&!p.disabled)||!can('approval_hierarchies','edit');
 return <div className="max-w-3xl space-y-4"><DmrPlantSourceStatus loading={source.loading} error={source.sourceError} refresh={source.refresh} allowSync/><div className="flex flex-wrap gap-3"><Select value={plant} onValueChange={setPlant} disabled={busy||plantsLoading||!!plantsError}><SelectTrigger aria-label="Hierarchy plant" className="w-64 max-w-full"><SelectValue placeholder="Select plant"/></SelectTrigger><SelectContent>{options.map(p=><SelectItem key={p.value} value={p.value} disabled={p.disabled&&!p.historical}>{p.label}</SelectItem>)}</SelectContent></Select><Select value={type} onValueChange={setType} disabled={busy}><SelectTrigger aria-label="Hierarchy receipt type" className="w-32"><SelectValue/></SelectTrigger><SelectContent>{['DMR','DSR','DER'].map(t=><SelectItem key={t} value={t}>{t}</SelectItem>)}</SelectContent></Select></div>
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
 {plant&&!loading&&!error&&!savedHierarchy&&<p role="status" className="text-sm text-muted-foreground">No approval hierarchy configured for this plant and receipt type.</p>}
 <div className="flex flex-wrap gap-2"><Button variant="outline" disabled={locked||!plant||steps.length>=20||!!error} onClick={()=>setSteps(old=>[...old,{roleId:'',userId:''}])}><Plus/>Add level</Button><Button variant="success" disabled={locked||!plant||peopleLoading||!!peopleError||!canSaveApprovalAssignments(steps,choices)||!!error} onClick={()=>void save()}>Save hierarchy</Button><Button variant="destructiveOutline" disabled={locked||!plant||!savedHierarchy||!!error} onClick={()=>void deleteHierarchy()}><Trash2 aria-hidden="true"/>Delete hierarchy</Button></div>
 <section className="space-y-3 border-t pt-4"><h3 className="font-semibold">SAP posting</h3>
 <MessageInfo summary="Select Manual, Automatic, or both." destructive={false}>
 <p>Manual allows users with posting permission to post through Create GRN or Service Entry without submitting for approval. If a receipt has already entered approval, complete that round first.</p>
 <p>Automatic posts submitted receipts after final approval. Select only Automatic to block manual posting, or select both to allow either route. Select at least one option for each target.</p>
 <p>SAP status, permissions and duplicate-posting checks still apply. Saving these settings does not itself post a receipt.</p>
 </MessageInfo><div className="space-y-4">
 {receiptPostingTargetOptions(type).map(kind=><fieldset key={kind} className="space-y-3" aria-label={`${kind} posting options`}>
 <div className="flex max-w-sm items-center justify-between gap-4"><label htmlFor={`posting-${kind}-manual`} className="cursor-pointer text-sm font-medium">{kind} Manual</label><Checkbox id={`posting-${kind}-manual`} aria-label={`${kind} Manual`} checked={postingRouteChoices(postingRows.find(row=>row.posting_kind===kind)).manual_enabled} disabled={locked||!plant||!!error} onCheckedChange={checked=>setPostingRows(old=>old.map(row=>row.posting_kind===kind?setPostingRoute(row,'manual_enabled',checked===true):row))} /></div>
 <div className="flex max-w-sm items-center justify-between gap-4"><label htmlFor={`posting-${kind}-automatic`} className="cursor-pointer text-sm font-medium">{kind} Automatic</label><Checkbox id={`posting-${kind}-automatic`} aria-label={`${kind} Automatic`} checked={postingRouteChoices(postingRows.find(row=>row.posting_kind===kind)).automatic_enabled} disabled={locked||!plant||!!error} onCheckedChange={checked=>setPostingRows(old=>old.map(row=>row.posting_kind===kind?setPostingRoute(row,'automatic_enabled',checked===true):row))}/></div>
 {postingRows.some(row=>row.posting_kind===kind&&!postingRouteChoices(row).manual_enabled&&!postingRouteChoices(row).automatic_enabled)&&<p role="alert" className="text-sm text-destructive">Select Manual or Automatic for {kind}.</p>}
 </fieldset>)}

 <Button variant="success" disabled={locked||!plant||!savedHierarchy||!!error||postingSelectionError} onClick={()=>void savePosting()}>Save posting settings</Button></div></section></div>;
}
