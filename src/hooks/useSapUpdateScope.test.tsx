import { act, renderHook } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import { setUserScope } from '@/lib/userScope';
import { useSapUpdate } from './useSapUpdate';
import type { SapApi } from '@/lib/sapApisStore';
vi.mock('./useSapProxy',()=>({resolveProxyUrl:()=> 'http://localhost:8080',resolveProxySecret:()=>'',describeFetchError:()=> 'error'}));
const api={name:'Update DMR',updateEndpoint:'/api/gate/headers/{GateId}',requestHeaderFields:[{key:'Plant',label:'Plant',type:'string'}]} as SapApi;
afterEach(()=>{setUserScope(null);vi.unstubAllGlobals();});
it('blocks changing a DMR into another plant before any SAP request',async()=>{
  setUserScope({userId:'u',ready:true,plant:{id:'p1',code:'2007',name:'First'},role:{id:'r1',name:'Entry',is_master:false}});
  const fetch=vi.fn();vi.stubGlobal('fetch',fetch);
  const {result}=renderHook(()=>useSapUpdate(api));
  let saved;
  await act(async()=>{saved=await result.current.submit({GateId:'20070001',Plant:'2007'},{Plant:'2008'});});
  expect(saved).toEqual({ok:false,error:'The updated DMR must belong to the selected plant.'});
  expect(fetch).not.toHaveBeenCalled();
});
