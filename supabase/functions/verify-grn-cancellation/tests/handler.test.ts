import { state } from './mock-client.ts';
const oldEnv=Deno.env.get,oldServe=Deno.serve,oldFetch=globalThis.fetch;
let handler:((req:Request)=>Promise<Response>)|undefined;
Deno.env.get=(key:string)=>({SUPABASE_URL:'https://test.example',SUPABASE_ANON_KEY:'public-test',SUPABASE_SERVICE_ROLE_KEY:'private-test'}[key]);
Deno.serve=((fn:typeof handler)=>{handler=fn;return {} as Deno.HttpServer;}) as typeof Deno.serve;
globalThis.fetch=()=>{throw new Error('No SAP request is allowed in the permission test');};
await import('../index.ts');
Deno.test('SES permission alone cannot authorize GRN cancellation verification',async()=>{
 try {
  if(!handler)throw new Error('Handler not loaded');
  const request=()=>handler?.(new Request('https://test.example/functions/v1/verify-grn-cancellation',{method:'POST',body:JSON.stringify({gateId:'TEST001'})}));
  const denied=await request();
  if(denied?.status!==403||state.tables.includes('receipt_postings'))throw new Error('SES-only permission must stop before any GRN read');
  if(!state.calls.some(call=>call.name==='grn_cancel_actor_allowed'&&call.args._actor==='10000000-0000-4000-8000-000000000001'&&call.args._gate==='TEST001'&&call.args._recovery===true))throw new Error('Must check receipt-specific server-authorized recovery, not shared GRN/SES permission');
  state.grn=true;
  await request();
  if(!state.tables.includes('receipt_postings'))throw new Error('Create GRN permission should pass the existing permission gate');
 } finally {Deno.env.get=oldEnv;Deno.serve=oldServe;globalThis.fetch=oldFetch;}
});
