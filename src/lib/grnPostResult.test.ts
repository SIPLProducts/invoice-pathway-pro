import { describe, expect, it } from "vitest";
import { grnResultDocuments, sapResponseText, sapResponseDetails } from "./grnPostResult";

describe("GRN response documents", () => {
  it('preserves SAP errors and nested diagnostics while redacting credentials', () => {
    const response = { error: { code: 'SABP_BEHV/100', message: 'No material document returned', target: '$Parameter/_it', innererror: { transaction: 'TX1' } }, password: 'private', authorization: 'private' };
    const text = sapResponseText(response);
    expect(JSON.parse(text)).toEqual({ ...response, password: '[redacted]', authorization: '[redacted]' });
    expect(sapResponseDetails({ httpStatus: 400, responseText: text })).toEqual([{ label: 'HTTP status', value: '400' }, { label: 'SAP response', value: text, newGroup: true }]);
  });
  it("shows repeated material document 5000001687 only once", () => {
    const doc = { GateId: "2008260011", MaterialDoc: "5000001687", MaterialDocYear: "2026", ServiceEntrySheet: "" };
    expect(grnResultDocuments({ value: [doc, { ...doc }] })).toEqual([doc]);
  });
  it("retains distinct documents and service entry sheets", () => {
    const docs = [{ GateId: "2008260011", MaterialDoc: "5000001687", MaterialDocYear: "2026" }, { GateId: "2008260011", MaterialDoc: "5000001688", MaterialDocYear: "2026", ServiceEntrySheet: "100" }];
    expect(grnResultDocuments({ value: docs })).toEqual(docs);
  });
});