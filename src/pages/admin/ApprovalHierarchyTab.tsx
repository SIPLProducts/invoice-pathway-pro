import { useEffect, useState } from 'react';
import { Button } from '@/components/ui/button';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/lib/auth';
import type { PlantRow, RoleRow } from '@/lib/rbac';
import { toast } from 'sonner';
import { ArrowUp, ArrowDown, Plus, Trash2 } from 'lucide-react';
import { useDmrPlants } from '@/hooks/useDmrPlants';
import { dmrPlantOptions } from '@/lib/dmrPlants';
import { DmrPlantSourceStatus } from '@/components/DmrPlantSourceStatus';
export function ApprovalHierarchyTab({plants,roles}:{plants:PlantRow[];roles:RoleRow[]}) {
 const {can}=useAuth();
 const source=useDmrPlants();
 const [existingPlantIds,setExistingPlantIds]=useState<string[]>([]);
 useEffect(()=>{let cancelled=false;supabase.from('approval_hierarchies').select('plant_id').then(({data,error})=>{if(!cancelled&&!error)setExistingPlantIds((data??[]).map(x=>x.plant_id));});return()=>{cancelled=true;};},[]);
 const options=source.sourceError?[]:dmrPlantOptions(source.data?.codes??[],source.data?.plants??plants,existingPlantIds);
 const [plant,setPlant]=useState('');const [type,setType]=useState('DMR');const [steps,setSteps]=useState<string[]>([]);
 const [postingKind,setPostingKind]=useState('None');const [postingMode,setPostingMode]=useState('Manual');
 const [loading,setLoading]=useState(false);const [busy,setBusy]=useState(false);const [error,setError]=useState('');
 useEffect(()=>{let cancelled=false;setSteps([]);setError('');if(!plant)return;setLoading(true);
 supabase.from('approval_hierarchies').select('role_ids,posting_kind,posting_mode').eq('plant_id',plant).eq('receipt_type',type).maybeSingle().then(({data,error})=>{if(cancelled)return;if(error)setError(error.message);else {setSteps(data?.role_ids??[]);setPostingKind(data?.posting_kind??'None');setPostingMode(data?.posting_mode??'Manual');}setLoading(false);});
 return()=>{cancelled=true;};},[plant,type]);
 async function save(){setBusy(true);try{const {error}=await supabase.rpc('save_approval_hierarchy',{_plant:plant,_type:type,_roles:steps});if(error)throw error;toast.success('Approval hierarchy saved');}catch(e){toast.error((e as {message?:string}).message??'Could not save hierarchy');}finally{setBusy(false);}}
 async function savePosting(){setBusy(true);try{const {error}=await supabase.rpc('save_posting_config',{_plant:plant,_type:type,_kind:postingKind,_mode:postingMode});if(error)throw error;toast.success('Posting settings saved');}catch(e){toast.error((e as {message?:string}).message??'Could not save posting settings');}finally{setBusy(false);}}
 function move(i:number,offset:number){setSteps(old=>{const next=[...old];const a=next[i];const b=next[i+offset];if(a===undefined||b===undefined)return old;next[i]=b;next[i+offset]=a;return next;});}
 const locked=loading||busy||source.loading||!!source.sourceError||!options.some(p=>p.id===plant&&!p.disabled)||!can('role_management','edit');
 return <div className="max-w-3xl space-y-4"><DmrPlantSourceStatus loading={source.loading} error={source.sourceError} refresh={source.refresh} allowSync/><div className="flex flex-wrap gap-3"><Select value={plant} onValueChange={setPlant} disabled={busy||source.loading||!!source.sourceError}><SelectTrigger aria-label="Hierarchy plant" className="w-64 max-w-full"><SelectValue placeholder="Select plant"/></SelectTrigger><SelectContent>{options.map(p=><SelectItem key={p.value} value={p.value} disabled={p.disabled&&!p.historical}>{p.label}</SelectItem>)}</SelectContent></Select><Select value={type} onValueChange={setType} disabled={busy}><SelectTrigger aria-label="Hierarchy receipt type" className="w-32"><SelectValue/></SelectTrigger><SelectContent>{['DMR','DSR','DER'].map(t=><SelectItem key={t} value={t}>{t}</SelectItem>)}</SelectContent></Select></div>
 {loading?<p role="status">Loading hierarchy…</p>:error?<p role="alert">{error}</p>:<ol className="space-y-3">{steps.map((id,i)=><li key={i} className="flex flex-wrap items-center gap-2"><span className="w-16 text-sm">Level {i+1}</span><Select value={id||undefined} onValueChange={v=>setSteps(old=>old.map((x,j)=>j===i?v:x))} disabled={locked}><SelectTrigger aria-label={`Level ${i+1} role`} className="w-56"><SelectValue placeholder="Select approval role"/></SelectTrigger><SelectContent>{roles.filter(r=>r.status==='active'&&(!steps.includes(r.id)||r.id===id)).map(r=><SelectItem key={r.id} value={r.id}>{r.name}</SelectItem>)}</SelectContent></Select><Button size="icon" variant="outline" title="Move up" aria-label={`Move level ${i+1} up`} disabled={locked||i===0} onClick={()=>move(i,-1)}><ArrowUp/></Button><Button size="icon" variant="outline" title="Move down" aria-label={`Move level ${i+1} down`} disabled={locked||i===steps.length-1} onClick={()=>move(i,1)}><ArrowDown/></Button><Button size="icon" variant="destructiveOutline" title="Remove level" aria-label={`Remove level ${i+1}`} disabled={locked} onClick={()=>setSteps(old=>old.filter((_,j)=>j!==i))}><Trash2/></Button></li>)}</ol>}
 <div className="flex flex-wrap gap-2"><Button variant="outline" disabled={locked||!plant||steps.length>=20||!!error} onClick={()=>setSteps(old=>[...old,''])}><Plus/>Add level</Button><Button variant="success" disabled={locked||!plant||!steps.length||steps.some(x=>!x)||!!error} onClick={()=>void save()}>Save hierarchy</Button></div>
 <section className="space-y-3 border-t pt-4"><h3 className="font-semibold">SAP posting</h3><div className="flex flex-wrap gap-3">
 <Select value={postingKind} onValueChange={v=>{setPostingKind(v);if(v==='None')setPostingMode('Manual');}} disabled={locked||!plant}><SelectTrigger aria-label="Posting target" className="w-48"><SelectValue/></SelectTrigger><SelectContent><SelectItem value="None">Existing manual screens</SelectItem><SelectItem value="GRN">GRN</SelectItem><SelectItem value="SES">SES</SelectItem></SelectContent></Select>
 <Select value={postingMode} onValueChange={setPostingMode} disabled={locked||!plant||postingKind==='None'}><SelectTrigger aria-label="Posting mode" className="w-56"><SelectValue/></SelectTrigger><SelectContent><SelectItem value="Manual">Manual</SelectItem><SelectItem value="Automatic">Automatic after approval</SelectItem></SelectContent></Select>
 <Button variant="success" disabled={locked||!plant||!!error} onClick={()=>void savePosting()}>Save posting settings</Button></div></section></div>;
}
