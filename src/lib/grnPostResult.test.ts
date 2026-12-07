import { describe, expect, it } from "vitest";
import { grnResultDocuments, sapResponseText, sapResponseDetails } from "./grnPostResult";

describe("GRN response documents", () => {
  it('preserves SAP errors and nested diagnostics while redacting credentials', () => {
    const response = { error: { code: 'SABP_BEHV/100', message: 'No material document returned', target: '$Parameter/_it', innererror: { transaction: 'TX1' } }, password: 'private', authorization: 'private' };
    const text = sapResponseText(response);
    expect(JSON.parse(text)).toEqual({ ...response, password: '[redacted]', authorization: '[redacted]' });
    expect(sapResponseDetails({ httpStatus: 400, responseText: text })).toEqual([
      { label: 'HTTP status', value: '400' },
      { label: 'Error code', value: 'SABP_BEHV/100' },
      { label: 'Error message', value: 'No material document returned' },
    ]);
  });
  it('extracts the original SAP code and message from the middleware wrapper', () => {
    expect(sapResponseDetails({ httpStatus: 400, responseText: JSON.stringify({ error: { code: 'sap_error', message: 'Wrapper message', sapBody: { error: { code: 'SABP_BEHV/100', message: { value: 'No material document returned' }, target: '$Parameter/_it' } } } }) })).toEqual([
      { label: 'HTTP status', value: '400' },
      { label: 'Error code', value: 'SABP_BEHV/100' },
      { label: 'Error message', value: 'No material document returned' },
    ]);
  });
  it('keeps retry safety separate without replacing the original SAP error', () => {
    const warning = 'Verify the outcome in SAP before retrying; duplicate protection is active.';
    expect(sapResponseDetails({ error: `Posting failed\n${warning}`, responseText: JSON.stringify({ error: { message: 'SAP rejected the request' } }) })).toEqual([
      { label: 'Error message', value: 'SAP rejected the request' },
      { label: 'Retry safety', value: warning },
    ]);
  });
  it.each([undefined, 'not JSON', JSON.stringify({ unexpected: 'diagnostics' })])('uses an available fallback without inventing status or code', (responseText) => {
    expect(sapResponseDetails({ error: 'Connection failed', responseText })).toEqual([{ label: 'Error message', value: 'Connection failed' }]);
  });
  it('keeps success identifiers without displaying the returned body', () => {
    const details = [{ label: 'Material Document', value: '5000001687 / 2026' }];
    expect(sapResponseDetails({ httpStatus: 200, responseText: JSON.stringify({ value: [{ MaterialDoc: '5000001687' }] }) }, details)).toEqual(details);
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