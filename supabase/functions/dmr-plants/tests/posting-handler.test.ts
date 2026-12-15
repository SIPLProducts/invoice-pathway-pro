import { actor, plant, state } from './mock-client.ts';
let handler: ((request: Request) => Promise<Response>) | undefined;
let writes = 0;
Deno.env.get = (key: string) => key === 'DMR_MIDDLEWARE_ALLOWED_ORIGINS' ? 'https://192.168.1.40:9000' : ({ SUPABASE_URL: 'https://backend.example.test', SUPABASE_ANON_KEY: 'test-public', SUPABASE_SERVICE_ROLE_KEY: 'test-private' }[key]);
Deno.serve = ((callback: typeof handler) => { handler=callback; return {} as Deno.HttpServer; }) as typeof Deno.serve;
globalThis.fetch = async (_url,init) => {
 if(init?.method!=='GET') { writes++;throw new Error('SAP write forbidden'); }
 return new Response(JSON.stringify({value:[{GateId:'2007260101',Plant:'2007'}]}));
};
await import('../index.ts');
async function request(body: unknown) {
 if(!handler)throw new Error('Missing handler');
 return handler(new Request('https://backend.example.test/functions/v1/dmr-plants',{method:'POST',headers:{Authorization:'Bearer test-session'},body:JSON.stringify(body)}));
}
function assert(value:boolean,message:string){if(!value)throw new Error(message);}
Deno.test('posting plant binds actual signed-in actor to server-fetched SAP plant and returns independent choices',async()=>{
 for(const [manual,automatic] of [[true,false],[false,true],[true,true]]) {
  state.manual=manual;state.automatic=automatic;state.calls=[];
  const response=await request({action:'postingPlant',gateId:'2007260101',kind:'GRN'});
  const data=await response.json();
  assert(response.status===200&&data.plantId===plant&&data.manual_enabled===manual&&data.automatic_enabled===automatic,'choices must be exact');
  const bind=state.calls.find(c=>c.name==='bind_receipt_posting_plant');
  assert(bind?.args._actor===actor&&bind.args._code==='2007'&&bind.args._kind==='GRN','binding must use actor and SAP code');
  assert(!state.calls.some(c=>c.name==='receipt_approval_action'||c.name==='receipt_posting_command')&&writes===0,'no approval or SAP posting during plant verification');
 }
});
Deno.test('posting plant denies unsigned users and missing posting permission',async()=>{
 state.authenticated=false;assert((await request({action:'postingPlant',gateId:'2007260101',kind:'GRN'})).status===401,'authentication required');
 state.authenticated=true;state.permission=false;
 assert((await request({action:'postingPlant',gateId:'2007260101',kind:'GRN'})).status===403,'posting permission required');
 state.permission=true;
});
Deno.test('posting plant fails closed on settings read failure and forged plant input',async()=>{
 state.settingsError=true;
 assert((await request({action:'postingPlant',gateId:'2007260101',kind:'GRN'})).status===400,'failed settings cannot imply manual access');
 state.settingsError=false;
 assert((await request({action:'postingPlant',gateId:'2007260101',kind:'GRN',plantId:plant})).status===400,'plant must be fetched not supplied');
});
