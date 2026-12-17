export const state = { grn:false, ses:true, dmr:false, calls:[] as {name:string;args:Record<string,unknown>}[], tables:[] as string[] };
export function createClient() {
  return {
    auth:{ getUser:async()=>({data:{user:{id:'10000000-0000-4000-8000-000000000001'}},error:null}) },
    rpc:async(name:string,args:Record<string,unknown>)=>{
      state.calls.push({name,args});
      if(name==='grn_cancel_actor_allowed')return {data:state.grn,error:null};
      const key=args._screen_key;
      return {data:key==='grn_create'?state.grn:key==='grn'?state.grn||state.ses:key==='dmr'?state.dmr:false,error:null};
    },
    from:(table:string)=>{
      state.tables.push(table);
      const data=table==='profiles'?{status:'active',deleted_at:null}:table==='receipt_postings'?{state:'Posted',documents:[],updated_at:'test-time'}:null;
      const query={select:()=>query,eq:()=>query,in:()=>query,maybeSingle:async()=>({data,error:null}),then:(resolve:(value:{data:unknown[];error:null})=>unknown)=>Promise.resolve(resolve({data:[],error:null}))};
      return query;
    },
  };
}
