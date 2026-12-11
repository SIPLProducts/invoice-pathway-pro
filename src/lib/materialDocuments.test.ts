import { describe, expect, it } from "vitest";
import { ALL_MAT_DOC_API, GATE_MAT_DOC_API, MATERIAL_DOCUMENT_APIS, materialDocumentKey, materialDocumentNextPath, materialDocumentPath, materialDocumentRequest, readMaterialDocumentPage, refreshAllMaterialDocumentConfig, refreshSpecificMaterialDocumentConfig, scopeMaterialDocuments } from "./materialDocuments";

const all = MATERIAL_DOCUMENT_APIS.find((a) => a.name === ALL_MAT_DOC_API);
const gate = MATERIAL_DOCUMENT_APIS.find((a) => a.name === GATE_MAT_DOC_API);
const path = "/sap/opu/odata4/sap/zsb_gatematdoc_o4/srvd/sap/zsd_gatematdoc/0001/ZC_GateMatDoc";
const specificPath = "/sap/opu/odata4/sap/zsb_gatematdoc_o4/srvd_a2x/sap/zsd_gatematdoc/0001/ZC_GateMatDoc";
const host = "https://example.sap.test";
const row = { MaterialDoc: "5000001585", MaterialDocYear: "2026", MaterialDocItem: "1", GateId: "0000000006", PostingDate: "2026-10-22", CreatedBy: "CB9980000000", CreatedAt: "2026-10-22T10:20:06.055765Z" };

describe("material-document reads", () => {
  it("all mode ignores any previous Gate ID", () => {
    expect(materialDocumentRequest("all", "0000000006")).toEqual({ apiName: ALL_MAT_DOC_API, gateId: "" });
  });
  it("specific mode never falls back to all documents for an empty ID", () => {
    expect(materialDocumentRequest("specific", " ")).toBeNull();
    expect(materialDocumentRequest("specific", " 0000000006 ")).toEqual({ apiName: GATE_MAT_DOC_API, gateId: "0000000006" });
  });
  it("uses the supplied specific-read tenant without changing the all-read host", () => {
    expect(gate?.baseUrl).toBe("https://1f674db9-07aa-4869-885b-435d1624cc4c.abap.us10.hana.ondemand.com");
    expect(all?.baseUrl).toBe("https://1f674db9-07aa-4869-885b-435d1624cc4c.abap.us10.hana.ondemand.com");
  });
  it("preserves both original and reversal documents from the supplied response", () => {
    const original = { ...row, CancelRefDoc: "", CancelRefYear: "0" };
    const reversal = { ...row, MaterialDoc: "5000001597", PostingDate: "2026-10-26", CancelRefDoc: "5000001585", CancelRefYear: "2026" };
    expect(readMaterialDocumentPage({ value: [original, reversal] }).rows).toEqual([original, reversal]);
    expect(materialDocumentKey(original)).not.toBe(materialDocumentKey(reversal));
  });
  it("uses the updated All Mat Doc URL without any Gate ID filter", () => {
    if (!all) throw new Error("Missing all-document API");
    expect(`${all.baseUrl}${materialDocumentPath(all)}`).toBe("https://1f674db9-07aa-4869-885b-435d1624cc4c.abap.us10.hana.ondemand.com/sap/opu/odata4/sap/zsb_gatematdoc_o4/srvd_a2x/sap/zsd_gatematdoc/0001/ZC_GateMatDoc");
    expect(all.method).toBe("GET");
    expect(all.scripts?.csrfFetch).toBe(false);
  });
  it("matches the document's Gate ID filter and keeps leading zeros", () => {
    if (!gate) throw new Error("Missing Gate ID API");
    expect(materialDocumentPath(gate, "0000000006")).toBe(`${specificPath}?$filter=GateId%20eq%20'0000000006'`);
    expect(materialDocumentPath(gate, "2008260002")).toBe(`${specificPath}?$filter=GateId%20eq%20'2008260002'`);
    expect(gate.method).toBe("GET");
    expect(gate.scripts?.csrfFetch).toBe(false);
  });
  it("escapes apostrophes and query characters in Gate IDs", () => {
    if (!gate) throw new Error("Missing Gate ID API");
    expect(materialDocumentPath(gate, " a'b&x ")).toBe(`${specificPath}?$filter=GateId%20eq%20'a''b%26x'`);
  });
  it("rejects a missing Gate ID and unresolved placeholders", () => {
    if (!gate) throw new Error("Missing Gate ID API");
    expect(() => materialDocumentPath(gate, " ")).toThrow("Enter a Gate ID");
    expect(() => materialDocumentPath({ endpoint: `${path}?x={unknown}` })).toThrow("unsupported placeholder");
  });
  it("maps the exact SAP sample without changing identifiers or dates", () => {
    expect(readMaterialDocumentPage({ value: [row], "@odata.context": "$metadata#ZC_GateMatDoc" })).toEqual({ rows: [row], next: null });
  });
  it("keeps separate document items and years distinct", () => {
    const keys = [row, { ...row, MaterialDocItem: "2" }, { ...row, MaterialDocYear: "2025" }, { ...row, GateId: "0000000007" }].map(materialDocumentKey);
    expect(new Set(keys).size).toBe(4);
    expect(materialDocumentKey({ material_doc: "5000001585", material_doc_year: "2026", material_doc_item: "1", gate_id: "0000000006" })).toBe(materialDocumentKey(row));
  });
  it("reads pagination and resolves relative and absolute same-service links", () => {
    expect(readMaterialDocumentPage({ value: [row], "@odata.nextLink": "ZC_GateMatDoc?$skiptoken=20" }).next).toBe("ZC_GateMatDoc?$skiptoken=20");
    expect(materialDocumentNextPath("ZC_GateMatDoc?$skiptoken=20", path, host)).toBe(`${path}?$skiptoken=20`);
    expect(materialDocumentNextPath(`${host}${path}?$skiptoken=40`, path, host)).toBe(`${path}?$skiptoken=40`);
    expect(materialDocumentNextPath("?$skiptoken=60", path, host)).toBe(`${path}?$skiptoken=60`);
  });
  it("rejects pagination outside the configured service and host", () => {
    expect(() => materialDocumentNextPath(`https://other.test${path}`, path, host)).toThrow("outside");
    expect(() => materialDocumentNextPath("/sap/another/Entity", path, host)).toThrow("outside");
    expect(() => materialDocumentNextPath(`https://user:pass@example.sap.test${path}`, path, host)).toThrow("outside");
  });
  it("rejects malformed collections instead of treating them as successful empty results", () => {
    expect(() => readMaterialDocumentPage({ value: {} })).toThrow("did not return");
    expect(readMaterialDocumentPage({ value: [] }).rows).toEqual([]);
  });
  it("refreshes previous specific addresses without changing other settings", () => {
    if (!gate) throw new Error("Missing Gate ID API");
    for (const baseUrl of [gate.baseUrl, "https://dde5e873-b32e-4495-9700-5a705108a5a6.abap.us10.hana.ondemand.com"]) {
      const previous = { ...gate, baseUrl, endpoint: `${path}?$filter=GateId eq '{gate_id}'`, description: "Saved description" };
      expect(refreshSpecificMaterialDocumentConfig(previous)).toEqual({ ...previous, baseUrl: gate.baseUrl, endpoint: gate.endpoint });
    }
    expect(refreshSpecificMaterialDocumentConfig(gate)).toBe(gate);
  });
  it("preserves custom targets and All Mat Doc settings", () => {
    if (!gate || !all) throw new Error("Missing material-document APIs");
    const custom = { ...gate, endpoint: "/sap/custom/Docs?$filter=GateId eq '{gate_id}'" };
    const customHost = { ...gate, baseUrl: "https://custom.sap.test", endpoint: `${path}?$filter=GateId eq '{gate_id}'` };
    expect(refreshSpecificMaterialDocumentConfig(custom)).toBe(custom);
    expect(refreshSpecificMaterialDocumentConfig(customHost)).toBe(customHost);
    expect(refreshSpecificMaterialDocumentConfig(all)).toBe(all);
  });
  it("refreshes recognized previous All Mat Doc addresses without changing other settings", () => {
    if (!all) throw new Error("Missing all-document API");
    for (const baseUrl of [all.baseUrl, "https://dde5e873-b32e-4495-9700-5a705108a5a6.abap.us10.hana.ondemand.com"]) {
      for (const endpoint of [path, `${path}?`]) {
        const previous = { ...all, baseUrl, endpoint, description: "Saved description", middleware: { url: "/api", secret: "test-only" } };
        expect(refreshAllMaterialDocumentConfig(previous)).toEqual({ ...previous, baseUrl: all.baseUrl, endpoint: specificPath });
      }
    }
    expect(refreshAllMaterialDocumentConfig(all)).toBe(all);
  });
  it("preserves specific-document settings and custom All Mat Doc targets", () => {
    if (!all || !gate) throw new Error("Missing material-document APIs");
    const custom = { ...all, endpoint: "/sap/custom/Docs" };
    const customHost = { ...all, baseUrl: "https://custom.sap.test", endpoint: path };
    const customQuery = { ...all, endpoint: `${path}?$top=5` };
    expect(refreshAllMaterialDocumentConfig(gate)).toBe(gate);
    expect(refreshAllMaterialDocumentConfig(custom)).toBe(custom);
    expect(refreshAllMaterialDocumentConfig(customHost)).toBe(customHost);
    expect(refreshAllMaterialDocumentConfig(customQuery)).toBe(customQuery);
  });
});
describe("material-document plant scope from Gate ID", () => {
  const scope = (code: string) => ({ userId: "u", ready: true, plant: { id: "p", code, name: code }, role: { id: "r", name: "Store", is_master: false } });
  const docs = [{ ...row, GateId: "2008260008", ServiceEntrySheet: "176" }, { ...row, GateId: "2007260081" }, { ...row, GateId: "0000000006" }, { ...row, GateId: "200" }];
  it("shows only documents whose Gate ID starts with the selected plant", () => {
    expect(scopeMaterialDocuments(docs, all, scope("2008")).map((r) => r.GateId)).toEqual(["2008260008"]);
    expect(scopeMaterialDocuments(docs, all, scope("2007")).map((r) => r.GateId)).toEqual(["2007260081"]);
  });
  it("returns the original rows unchanged", () => {
    expect(scopeMaterialDocuments(docs, all, scope("2008"))[0]).toBe(docs[0]);
  });
  it("prefers a real plant property over the Gate ID", () => {
    expect(scopeMaterialDocuments([{ ...row, GateId: "2008260008", Plant: "2007" }], all, scope("2008"))).toEqual([]);
    expect(scopeMaterialDocuments([{ ...row, GateId: "2008260008", Plant: "2007" }], all, scope("2007"))).toHaveLength(1);
  });
  it("shows nothing without a selected plant or role", () => {
    expect(scopeMaterialDocuments(docs, all, { ...scope("2008"), plant: null })).toEqual([]);
    expect(scopeMaterialDocuments(docs, all, { ...scope("2008"), role: null })).toEqual([]);
    expect(scopeMaterialDocuments(docs, all, { ...scope("2008"), ready: false })).toEqual([]);
  });
});
