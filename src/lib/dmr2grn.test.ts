import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { DMR2GRN_CONFIG, DMR2GRN_FIELDS, dmrTrackerRows, dmrTrackerExport } from './dmr2grn';
import { readSapScoped } from './sapConfiguredRead';
import { setUserScope } from './userScope';
import { screenDefinitions, screenModules, screenPermissionAllowed } from './screenAccess';
import { groupPermissionScreens } from './permissionMatrix';
vi.mock('./sapConnection', () => ({ ensureSapConnectionLoaded: vi.fn(), getSapConnection: () => ({ sapHost: DMR2GRN_CONFIG.baseUrl }) }));
vi.mock('@/hooks/useSapProxy', () => ({ resolveProxySecret: () => '', resolveProxyUrl: () => 'http://localhost:8080' }));
vi.mock('./sapTarget', () => ({ getSapTargetHeaders: () => ({}) }));
vi.mock('./sapCallLog', () => ({ logTag: () => ({}) }));
const fetchMock = vi.fn();
const result = (data: unknown, status = 200) => new Response(JSON.stringify(data), { status });
beforeEach(() => { vi.stubGlobal('fetch', fetchMock); fetchMock.mockReset(); setUserScope({userId:'tester', ready:true, plant:{id:'p1',code:'2007',name:'Plant'},role:{id:'r1',name:'Entry',is_master:false}}); });
afterEach(() => { setUserScope(null); vi.unstubAllGlobals(); });
it('reads 100 + 100 + 1 tracker records and retains distinct items, then scopes all pages', async () => {
  const records = Array.from({length:201}, (_, i) => ({SiteDocumentNo:'1000260001',ItemNo:String(i),PlantCode:i === 0 ? '2008' : '2007'}));
  fetchMock.mockResolvedValueOnce(result({value:records.slice(0,100),'@odata.nextLink':'DmrTracker?$skiptoken=100'}))
    .mockResolvedValueOnce(result({value:records.slice(100,200),'@odata.nextLink':'DmrTracker?$skiptoken=200'}))
    .mockResolvedValueOnce(result({value:records.slice(200)}));
  const rows = await readSapScoped(DMR2GRN_CONFIG,DMR2GRN_CONFIG.endpoint,new AbortController().signal);
  expect(rows).toHaveLength(200);
  expect(rows.at(-1)?.ItemNo).toBe('200');
  expect(fetchMock.mock.calls.map(call => call[1].headers['x-sap-path'])).toEqual([DMR2GRN_CONFIG.endpoint,DMR2GRN_CONFIG.endpoint+'?$skiptoken=100',DMR2GRN_CONFIG.endpoint+'?$skiptoken=200']);
  expect(fetchMock.mock.calls.every(call => call[1].credentials === 'omit' && !call[1].body && (!call[1].method || call[1].method === 'GET'))).toBe(true);
});
it('refuses partial results when a later page fails', async () => {
  fetchMock.mockResolvedValueOnce(result({value:[{PlantCode:'2007'}],'@odata.nextLink':'DmrTracker?$skiptoken=100'})).mockResolvedValueOnce(result({error:{message:'Tracker unavailable'}},503));
  await expect(readSapScoped(DMR2GRN_CONFIG,DMR2GRN_CONFIG.endpoint,new AbortController().signal)).rejects.toThrow('Tracker unavailable');
});
it('blocks repeated and off-service pagination links', async () => {
  fetchMock.mockResolvedValueOnce(result({value:[],'@odata.nextLink':DMR2GRN_CONFIG.endpoint}));
  await expect(readSapScoped(DMR2GRN_CONFIG,DMR2GRN_CONFIG.endpoint,new AbortController().signal)).rejects.toThrow('repeated');
  fetchMock.mockResolvedValueOnce(result({value:[],'@odata.nextLink':'https://other.example/sap/Tracker'}));
  await expect(readSapScoped(DMR2GRN_CONFIG,DMR2GRN_CONFIG.endpoint,new AbortController().signal)).rejects.toThrow('outside the configured service');
});
it('empty plant selection cannot read tracker data', async () => {
  setUserScope({userId:'tester',ready:true,plant:null,role:{id:'r1',name:'Entry',is_master:false}});
  expect(await readSapScoped(DMR2GRN_CONFIG,DMR2GRN_CONFIG.endpoint,new AbortController().signal)).toEqual([]);
  expect(fetchMock).not.toHaveBeenCalled();
});
it('searches all records, sorts numeric values and exports all matches rather than a page', () => {
  const source = Array.from({length:60}, (_,i) => ({VendorName:'ABC', Quantity:i, InvoiceNo:'INV', GrnPostingDate:null}));
  const rows = dmrTrackerRows(source,'abc','Quantity',true);
  expect(rows).toHaveLength(60); expect(rows[0].Quantity).toBe(59); expect(source[0].Quantity).toBe(0);
  const exported = dmrTrackerExport(rows,DMR2GRN_FIELDS);
  expect(exported).toHaveLength(60); expect(exported.at(-1)?.Quantity).toBe(0);
  expect(exported[0]['GRN Posting Date']).toBe('');
  expect(Object.keys(exported[0])).toHaveLength(22);
});
it('DMR2GRN requires independent read-only Access and has its own permission card', () => {
  expect(screenPermissionAllowed({ses_create:{view:true},dmr_all:{view:true}},'dmr2grn')).toBe(false);
  expect(screenPermissionAllowed({dmr2grn:{view:true}},'dmr2grn')).toBe(true);
  expect(screenPermissionAllowed({dmr2grn:{view:true}},'dmr2grn','create')).toBe(false);
  expect(screenDefinitions.find(s=>s.key==='dmr2grn')?.actions).toEqual([]);
  expect(screenModules.findIndex(s=>s.key==='dmr2grn')).toBe(screenModules.findIndex(s=>s.key==='ses')+1);
  expect(groupPermissionScreens([{id:'tracker-screen',key:'dmr2grn',name:'DMR2GRN',route:'/dmr2grn',sort_order:12}]).find(g=>g.key==='dmr2grn')?.screens[0].id).toBe('tracker-screen');
});
