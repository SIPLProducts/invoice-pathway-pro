import { corsHeaders } from 'npm:@supabase/supabase-js@2/cors';
import { createClient } from 'npm:@supabase/supabase-js@2';
import { z } from 'npm:zod@3.25.76';
import { asRecord, fieldValue, selectDmrApi, plantField, sapPlantCodes, gatePlantCode, readDmrPlants } from '../_shared/dmrPlants.ts';

const input = z.discriminatedUnion('action', [
  z.object({ action: z.literal('sync') }).strict(),
  z.object({ action: z.literal('postingPlant'), gateId: z.string().regex(/^[A-Za-z0-9_-]{1,64}$/), kind: z.enum(['GRN','SES']) }).strict(),
  z.object({ action: z.literal('correctType'), gateId: z.string().regex(/^[A-Za-z0-9_-]{1,64}$/), expectedType: z.enum(['DMR','DSR','DER']), receiptType: z.enum(['DMR','DSR','DER']) }).strict(),
  z.object({ action: z.enum(['submit', 'resubmit']), gateId: z.string().regex(/^[A-Za-z0-9_-]{1,64}$/), plantId: z.string().uuid().optional(), comment: z.string().max(2000).default(''), expectedLevel: z.number().int().optional(), expectedRound: z.number().int().optional() }).strict(),
]);
const json = (data: unknown, status=200) => new Response(JSON.stringify(data), {status,headers:{...corsHeaders,'Content-Type':'application/json'}});
Deno.serve(async req => {
  if(req.method==='OPTIONS')return new Response('ok',{headers:corsHeaders});
  if(req.method!=='POST')return json({error:'POST required'},405);
  try {
    const url=Deno.env.get('SUPABASE_URL');const anon=Deno.env.get('SUPABASE_ANON_KEY');const key=Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
    if(!url||!anon||!key)throw new Error('Server configuration unavailable.');
    const caller=createClient(url,anon,{global:{headers:{Authorization:req.headers.get('Authorization')??''}},auth:{persistSession:false}});
    const {data:auth,error:authError}=await caller.auth.getUser();
    if(authError||!auth.user)return json({error:'Sign in to load DMR plants.'},401);
    const parsed=input.safeParse(await req.json());if(!parsed.success)return json({error:'Invalid plant request.'},400);
    const body=parsed.data;const actor=auth.user.id;
    const service=createClient(url,key,{auth:{persistSession:false}});
    const [{data:profile},permission]=await Promise.all([service.from('profiles').select('status,deleted_at').eq('id',actor).maybeSingle(),service.rpc('has_permission',{_user_id:actor,_screen_key:body.action==='sync'?'user_management':body.action==='postingPlant'?(body.kind==='SES'?'ses_create':'grn_create'):body.action==='correctType'?'dmr_change':'dmr',_action:body.action==='sync'||body.action==='postingPlant'?'create':body.action==='correctType'?'edit':'view'})]);
    if(profile?.status!=='active'||profile.deleted_at||permission.error||permission.data!==true)return json({error:body.action==='sync'?'Plant-create permission required.':body.action==='postingPlant'?'Posting permission required.':'DMR submission permission required.'},403);
    if(body.action!=='sync'){
      const {data:receipt,error}=await service.from('receipt_records').select('created_by,receipt_type').eq('gate_id',body.gateId).maybeSingle();
      if(error||!receipt)return json({error:'Receipt type is Unknown; submission unavailable.'},400);
      if(body.action==='submit'&&receipt.created_by!==actor){const edit=await service.rpc('has_permission',{_user_id:actor,_screen_key:'dmr',_action:'edit'});if(edit.error||!edit.data)return json({error:'Not allowed to submit this receipt.'},403);}
      if(body.action==='resubmit'){const {data:a,error:e}=await service.from('receipt_approvals').select('submitted_by').eq('gate_id',body.gateId).maybeSingle();if(e||a?.submitted_by!==actor)return json({error:'Only the submitter may resubmit.'},403);}
    }
    const {data:settings,error:settingsError}=await service.from('sap_api_configs').select('name,config').order('created_at');
    if(settingsError)throw new Error('SAP settings could not be loaded.');
    const api=selectDmrApi(settings??[]);const connection=asRecord(settings?.find(s=>s.name==='__connection__')?.config);
    const rows=await readDmrPlants(api,connection,fetch,Deno.env.get('DMR_MIDDLEWARE_ALLOWED_ORIGINS') ?? '',Deno.env.get('DMR_MIDDLEWARE_INTERNAL_URL') ?? '');const field=plantField(api);
    if(body.action==='sync'){
      const {data:count,error}=await service.rpc('sync_dmr_plants',{_actor:actor,_codes:sapPlantCodes(rows,field)});
      if(error)throw new Error(error.message);return json({registered:count});
    }
    const code=gatePlantCode(rows,body.gateId,String(api.rowKey||'gate_id'),field);
    if(body.action==='postingPlant'){
      const {data:plantId,error:bindError}=await service.rpc('bind_receipt_posting_plant',{_actor:actor,_gate:body.gateId,_code:code,_kind:body.kind});
      if(bindError)throw new Error(bindError.message);
      const {data:receipt,error:receiptError}=await service.from('receipt_records').select('receipt_type').eq('gate_id',body.gateId).single();
      if(receiptError)throw new Error('Receipt type unavailable.');
      const {data:hierarchy,error:hierarchyError}=await service.from('approval_hierarchies').select('id').eq('plant_id',plantId).eq('receipt_type',receipt.receipt_type).maybeSingle();
      if(hierarchyError)throw new Error('Posting settings unavailable.');
      const result=hierarchy?await service.from('approval_posting_configs').select('manual_enabled,automatic_enabled').eq('hierarchy_id',hierarchy.id).eq('kind',body.kind).maybeSingle():{data:null,error:null};
      if(result.error)throw new Error('Posting settings unavailable.');
      return json({plantId,manual_enabled:result.data?.manual_enabled??true,automatic_enabled:result.data?.automatic_enabled??false});
    }
    if(body.action==='correctType'){
      const key=String(api.rowKey||'gate_id');
      const receipts=rows.filter(row=>String(fieldValue(row,key)??'').trim()===body.gateId);
      // SAP posting evidence must never be relabelled, even when app history is missing.
      if(!receipts.length)throw new Error('Exact SAP receipt required; refresh before changing type.');
      for(const receipt of receipts){
        const status=fieldValue(receipt,'GateStatus');
        if(status===undefined)throw new Error('SAP receipt status could not be verified; type change blocked.');
        if(String(status??'').trim() && String(status).trim().toUpperCase()!=='OPEN')throw new Error('Receipt is posted, cancelled or not open in SAP; type change blocked.');
      }
      const {data,error}=await service.rpc('correct_receipt_type',{_actor:actor,_gate:body.gateId,_expected:body.expectedType,_type:body.receiptType,_code:code});
      if(error)throw new Error(error.message);return json(data);
    }
    const {data:plantId,error:bindError}=await service.rpc('bind_dmr_approval_plant',{_actor:actor,_gate:body.gateId,_code:code});
    if(bindError)throw new Error(bindError.message);
    if(body.plantId&&body.plantId!==plantId)return json({error:'The DMR plant changed. Refresh before submitting.'},409);
    const {data:id,error}=await caller.rpc('receipt_approval_action',{_gate:body.gateId,_action:body.action,_plant:plantId,_comment:body.comment,_expected_level:body.expectedLevel,_expected_round:body.expectedRound});
    if(error)throw new Error(error.message);return json({approvalId:id,plantId});
  } catch(e){return json({error:e instanceof Error?e.message:'DMR plants could not be verified.'},400);}
});