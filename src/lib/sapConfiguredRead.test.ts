import { setUserScope, type UserScope } from './userScope';
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { readSapConfigured, readSapScoped } from "./sapConfiguredRead";
import { GRN_PO_GATE_CONFIG, grnPoSearchPath } from "./grnPoSearch";
import { ALL_PO_LIST_CONFIG, groupPoItems } from "./allPoList";
import { duplicateInvoice } from "./dmrInvoice";
vi.mock("./sapConnection", () => ({ ensureSapConnectionLoaded: vi.fn(), getSapConnection: () => ({ sapHost: GRN_PO_GATE_CONFIG.baseUrl }) }));
vi.mock("@/hooks/useSapProxy", () => ({ resolveProxySecret: () => "", resolveProxyUrl: () => "http://localhost:8080" }));
vi.mock("./sapTarget", () => ({ getSapTargetHeaders: () => ({}), fillSapPath: (path: string, values: Record<string, string>) => path.replace("{po_number}", values.po_number).replace(/ /g, "%20") }));
vi.mock("./sapCallLog", () => ({ logTag: () => ({}) }));
const fetchMock = vi.fn();
const path = grnPoSearchPath(GRN_PO_GATE_CONFIG, "410000750");
const response = (data: unknown, status = 200) => new Response(JSON.stringify(data), { status });
describe("configured SAP reads", () => {
  beforeEach(() => { fetchMock.mockReset(); vi.stubGlobal("fetch", fetchMock); });
  it("counts distinct PO items across all pages of the All PO List API", async () => {
    const first = { PoNumber: "470000176", GateId: "2005260011", ItemNo: "10" };
    fetchMock.mockResolvedValueOnce(response({ value: [first], "@odata.nextLink": "GateItem?$skiptoken=next" })).mockResolvedValueOnce(response({ value: [first, { ...first, ItemNo: "20" }] }));
    const groups = groupPoItems(await readSapConfigured(ALL_PO_LIST_CONFIG, ALL_PO_LIST_CONFIG.endpoint, new AbortController().signal));
    expect(groups[0]?.rows).toHaveLength(2);
    expect(groups[0]?.gateCount).toBe(1);
    expect(fetchMock.mock.calls[0]?.[1].credentials).toBe("omit");
    expect(fetchMock.mock.calls[0]?.[1].headers["x-sap-path"]).toBe(ALL_PO_LIST_CONFIG.endpoint.replace(/ /g, "%20"));
  });
  it("finds a duplicate invoice on a later DMR page without dropping configured filters", async () => {
    const api = { ...GRN_PO_GATE_CONFIG, endpoint: GRN_PO_GATE_CONFIG.endpoint.split("?")[0] + "?$filter=Plant%20eq%20'2007'", responseHeaderFields: [], rowKey: "gate_id" };
    fetchMock.mockResolvedValueOnce(response({ value: [{ Plant: "2007", Vendor: "001234", InvoiceNo: "OTHER" }], "@odata.nextLink": "GateItem?$skiptoken=page2" }))
      .mockResolvedValueOnce(response({ value: [{ Plant: "2007", Vendor: "001234", InvoiceNo: "INV-007", GateId: "2007260101" }] }));
    const rows = await readSapConfigured(api, api.endpoint, new AbortController().signal);
    expect(duplicateInvoice(rows, { plant: "2007", vendor: "001234", invoice: "INV-007" }, api)).toEqual({ duplicate: true, gateId: "2007260101" });
    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(fetchMock.mock.calls[0]?.[1].headers["x-sap-path"]).toBe(api.endpoint);
  });
  it("reads every page within the configured service and uses cookie-free GETs", async () => {
    fetchMock.mockResolvedValueOnce(response({ value: [{ GateId: "2007260011" }], "@odata.nextLink": "GateItem?$skiptoken=next" })).mockResolvedValueOnce(response({ value: [{ GateId: "2007260012" }] }));
    expect(await readSapConfigured(GRN_PO_GATE_CONFIG, path, new AbortController().signal)).toEqual([{ GateId: "2007260011" }, { GateId: "2007260012" }]);
    expect(fetchMock).toHaveBeenCalledTimes(2);
    const init = fetchMock.mock.calls[0]?.[1];
    expect(init.credentials).toBe("omit");
    expect(init.method).toBeUndefined();
    expect(init.headers.Cookie).toBeUndefined();
    expect(init.headers["x-sap-path"]).toBe(path);
    expect(fetchMock.mock.calls[1]?.[1].headers["x-sap-path"]).toBe(path.split("?")[0] + "?$skiptoken=next");
  });
  it("blocks off-origin pagination before making another request", async () => {
    fetchMock.mockResolvedValue(response({ value: [], "@odata.nextLink": "https://example.com/sap/Items" }));
    await expect(readSapConfigured(GRN_PO_GATE_CONFIG, path, new AbortController().signal)).rejects.toThrow("outside the configured service");
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });
  it("rejects repeated pagination rather than returning partial Gates", async () => {
    fetchMock.mockImplementation(async () => response({ value: [], "@odata.nextLink": path }));
    await expect(readSapConfigured(GRN_PO_GATE_CONFIG, path, new AbortController().signal)).rejects.toThrow("repeated pagination");
  });
  it("surfaces actual SAP failures and invalid response paths", async () => {
    fetchMock.mockResolvedValueOnce(response({ error: { message: "SAP unavailable" } }, 503)).mockResolvedValueOnce(response({ other: [] }));
    await expect(readSapConfigured(GRN_PO_GATE_CONFIG, path, new AbortController().signal)).rejects.toThrow("SAP unavailable");
    await expect(readSapConfigured(GRN_PO_GATE_CONFIG, path, new AbortController().signal)).rejects.toThrow("configured response path");
  });
  it("does not send a read aborted before connection loading completes", async () => {
    const ctrl = new AbortController(); ctrl.abort();
    await expect(readSapConfigured(GRN_PO_GATE_CONFIG, path, ctrl.signal)).rejects.toThrow();
    expect(fetchMock).not.toHaveBeenCalled();
  });
});
const workspace: UserScope = {userId:'tester',ready:true,plant:{id:'p1',code:'2007',name:'First'},role:{id:'r1',name:'Entry',is_master:false}};
afterEach(() => setUserScope(null));
describe('scoped operational reads', () => {
  beforeEach(() => { fetchMock.mockReset(); vi.stubGlobal('fetch',fetchMock); setUserScope(workspace); });
  it('filters all pages before counts/export while preserving the configured read path', async () => {
    fetchMock.mockResolvedValueOnce(response({value:[{GateId:'first',Plant:'2008'}],'@odata.nextLink':'GateItem?$skiptoken=page2'}))
      .mockResolvedValueOnce(response({value:[{GateId:'second',Plant:'2007'}]}));
    expect(await readSapScoped(ALL_PO_LIST_CONFIG,ALL_PO_LIST_CONFIG.endpoint,new AbortController().signal)).toEqual([{GateId:'second',Plant:'2007'}]);
    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(fetchMock.mock.calls[0]?.[1].headers['x-sap-path']).toBe(ALL_PO_LIST_CONFIG.endpoint.replace(/ /g,'%20'));
  });
  it('keeps validation reads complete even while a plant scope is selected', async () => {
    fetchMock.mockResolvedValue(response({value:[{Plant:'2007'},{Plant:'2008'}]}));
    expect(await readSapConfigured(ALL_PO_LIST_CONFIG,ALL_PO_LIST_CONFIG.endpoint,new AbortController().signal)).toEqual([{Plant:'2007'},{Plant:'2008'}]);
  });
  it('rejects stale results after the plant changes', async () => {
    fetchMock.mockImplementation(async () => { setUserScope({...workspace,plant:{id:'p2',code:'2008',name:'Second'}}); return response({value:[{Plant:'2007'}]}); });
    await expect(readSapScoped(ALL_PO_LIST_CONFIG,ALL_PO_LIST_CONFIG.endpoint,new AbortController().signal)).rejects.toThrow('Workspace changed');
  });
});
