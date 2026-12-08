import { beforeAll, afterAll, describe, expect, it, vi } from 'vitest';
import { dmrPlantPath, extractDmrPlants, dmrPlantOptions, resolveDmrApprovalPlant } from './dmrPlants';
import { gatePlantCode, plantField, readDmrPlants, sapPlantCodes, selectDmrApi } from '../../supabase/functions/_shared/dmrPlants';
import type { PlantRow } from './rbac';

const plants: PlantRow[] = [{id:'P1',code:'0010',name:'Existing plant',status:'active',deleted_at:null},{id:'P2',code:'2000',name:'Disabled plant',status:'inactive',deleted_at:null},{id:'P3',code:'3000',name:'Old plant',status:'active',deleted_at:null}];
const rows=[{GateId:'2007260084',Plant:'0010'},{GateId:'G2',Plant:'2000'},{GateId:'G3',Plant:'0010'},{GateId:'G4',Plant:'  '},{GateId:'G5',Plant:'9000'}];
describe('DMR plant choices and submission mapping',()=>{
 it('extracts unique nonblank plants and preserves leading zeros',()=>expect(extractDmrPlants(rows,'plant')).toEqual(['0010','2000','9000']));
 it('uses the configured Plant column rather than inventing a field',()=>{const api={responseHeaderFields:[{key:'WarehouseCode',label:'Plant',type:'string' as const}]};expect(dmrPlantPath(api)).toBe('WarehouseCode');expect(plantField(api)).toBe('WarehouseCode');});
 it('does not guess an ambiguous configured Plant column',()=>expect(()=>dmrPlantPath({responseHeaderFields:[{key:'Plant',label:'Plant',type:'string'},{key:'Warehouse',label:'Plant',type:'string'}]})).toThrow('ambiguous'));
 it('does not guess ambiguous SAP property aliases',()=>expect(extractDmrPlants([{PLANT:'0010',P_lant:'2000'}],'plant')).toEqual([]));
 it('maps SAP codes to existing IDs and disables inactive or unregistered plants',()=>{const options=dmrPlantOptions(['0010','2000','9000'],plants);expect(options.map(p=>[p.code,p.id,p.disabled])).toEqual([['0010','P1',false],['2000','P2',true],['9000',undefined,true]]);});
 it('does not offer old saved defaults absent from DMR data for new choices',()=>expect(dmrPlantOptions(['0010'],plants).map(p=>p.code)).toEqual(['0010']));
 it('retains existing assignments absent from DMR data without allowing new assignment',()=>expect(dmrPlantOptions(['0010'],plants,['P3']).find(p=>p.id==='P3')).toMatchObject({historical:true,disabled:true}));
 it('routes DMR 2007260084 only to its own mapped plant',()=>expect(resolveDmrApprovalPlant(rows,'2007260084','gate_id','plant',plants).id).toBe('P1'));
 it('blocks a mismatched historical approval plant',()=>expect(()=>resolveDmrApprovalPlant(rows,'2007260084','gate_id','plant',plants,'P3')).toThrow('differs'));
 it('blocks an inactive DMR plant',()=>expect(()=>resolveDmrApprovalPlant(rows,'G2','gate_id','plant',plants)).toThrow('inactive'));
 it('blocks unregistered DMR plants',()=>expect(()=>resolveDmrApprovalPlant(rows,'G5','gate_id','plant',plants)).toThrow('not registered'));
 it('blocks missing and conflicting DMR plants',()=>{expect(()=>resolveDmrApprovalPlant(rows,'G4','gate_id','plant',plants)).toThrow('unambiguous');expect(()=>gatePlantCode([...rows,{GateId:'2007260084',Plant:'2000'}],'2007260084','gate_id','plant')).toThrow('unambiguous');});
 it('keeps server extraction consistent with browser extraction',()=>expect(sapPlantCodes(rows,'plant')).toEqual(extractDmrPlants(rows,'plant')));
 it('selects the same configured preferred DMR list for server reads',()=>expect(selectDmrApi([{name:'Gate List',config:{method:'GET',status:'Active',endpoint:'/sap/custom/GateHeader'}},{name:'Get DMR List',config:{method:'GET',status:'Active',endpoint:'/sap/custom/Headers'}}]).name).toBe('Get DMR List'));
});
describe('server DMR plant reads',()=>{
 beforeAll(()=>vi.stubGlobal('AbortSignal',{timeout:()=>new AbortController().signal}));
 afterAll(()=>vi.unstubAllGlobals());
 const api={method:'GET',status:'Active',baseUrl:'https://sap.example.test',endpoint:'/sap/custom/Headers?$expand=Lines',rowsPath:'value'};
 const connection={middlewareUrl:'https://middleware.example.test/api',proxySecret:'test-only-secret'};
 const result=(data:unknown,status=200)=>new Response(JSON.stringify(data),{status});
 it('includes later-page plants using cookie-free configured GETs only',async()=>{const read=vi.fn().mockResolvedValueOnce(result({value:[{Plant:'0010'}],'@odata.nextLink':'Headers?$skiptoken=next'})).mockResolvedValueOnce(result({value:[{Plant:'2000'}]}));expect(sapPlantCodes(await readDmrPlants(api,connection,read),'plant')).toEqual(['0010','2000']);expect(read).toHaveBeenCalledTimes(2);expect(read.mock.calls[0]?.[0]).toBe('https://middleware.example.test/api/odata');expect(read.mock.calls[0]?.[1]).toMatchObject({method:'GET',credentials:'omit',redirect:'error'});expect(read.mock.calls[0]?.[1].headers.Cookie).toBeUndefined();expect(read.mock.calls[1]?.[1].headers['x-sap-path']).toContain('$skiptoken=next');});
 it('rejects off-service pagination instead of returning partial plant choices',async()=>{const read=vi.fn().mockResolvedValue(result({value:[], '@odata.nextLink':'https://other.example.test/sap/custom/Headers'}));await expect(readDmrPlants(api,connection,read)).rejects.toThrow('left the configured service');expect(read).toHaveBeenCalledTimes(1);});
 it('rejects repeated pagination',async()=>{const read=vi.fn().mockResolvedValue(result({value:[], '@odata.nextLink':api.endpoint}));await expect(readDmrPlants(api,connection,read)).rejects.toThrow('repeated');});
 it('rejects private or relative middleware URLs without a network call',async()=>{const read=vi.fn();for(const middlewareUrl of ['/api','https://127.0.0.1','https://172.16.0.1'])await expect(readDmrPlants(api,{middlewareUrl},read)).rejects.toThrow('public HTTPS');expect(read).not.toHaveBeenCalled();});
 it('reports failed SAP reads without falling back to static plants',async()=>{const read=vi.fn().mockResolvedValue(result({},503));await expect(readDmrPlants(api,connection,read)).rejects.toThrow('HTTP 503');});
});