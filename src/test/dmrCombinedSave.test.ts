import { describe, it, expect } from 'vitest';
import { dmrCombinedTarget, buildDmrCombinedBody } from '@/lib/dmrCombinedSave';
import type { SapApi } from '@/lib/sapApisStore';
const header = { endpoint: "/sap/test/0001/Receipts(ReceiptId='{gate_id}')", method: 'PATCH', baseUrl: 'https://sap.test' } as SapApi;
const batch = { endpoint: '/sap/test/0001/$batch', method: 'POST', baseUrl: 'https://sap.test', batchItemEndpoint: "Lines(ReceiptId='{gate_id}',LineId='{item_no}')" } as SapApi;
describe('explicit combined DMR target', () => {
  it('uses configured service, arbitrary entities and key properties without guessing', () => {
    expect(dmrCombinedTarget(header, batch)).toEqual({ error: null, headers: { 'x-sap-service-path': '/sap/test/0001', 'x-sap-header-entity': 'Receipts', 'x-sap-header-keys': 'ReceiptId', 'x-sap-item-entity': 'Lines', 'x-sap-item-keys': 'ReceiptId,LineId' } });
  });
  it.each([{ endpoint: '/sap/other/0001/$batch' }, { method: 'GET' as const }, { batchItemEndpoint: '' }, { batchItemEndpoint: 'Lines' }, { baseUrl: 'https://other.test' }])('rejects incompatible or incomplete batch settings %j', changes => {
    expect(dmrCombinedTarget(header, { ...batch, ...changes }).error).toBeTruthy();
  });
  it('rejects a composite header key unsupported by this middleware contract', () => {
    expect(dmrCombinedTarget({ ...header, endpoint: "/sap/test/0001/Receipts(ReceiptId='{gate_id}',Year='2026')" }, batch).error).toBeTruthy();
  });
  it('retains positional configured header keys', () => {
    expect(dmrCombinedTarget({ ...header, endpoint: "/sap/test/0001/Receipts('{gate_id}')" }, batch).headers['x-sap-header-keys']).toBe('');
  });
});
describe('combined DMR body', () => {
  const rows = [{ ItemNo: '020', Unit: 'EA', Quantity: 2 }, { ItemNo: '010', Unit: 'EA', Quantity: 3 }];
  it('keeps original reordered item IDs and pairs final Unit with Quantity', () => {
    expect(buildDmrCombinedBody('DR1', { Vendor: 'V' }, rows, { 1: { Quantity: 5, Unit: 'KG' } })).toEqual({ gateId: 'DR1', header: { Vendor: 'V' }, items: [{ item_no: '010', Quantity: 5, Unit: 'KG' }] });
  });
  it('supports header-only saves', () => {
    expect(buildDmrCombinedBody('DR1', { Remarks: 'Edit' }, rows, {})).toEqual({ gateId: 'DR1', header: { Remarks: 'Edit' }, items: [] });
  });
  it.each(['-1', '', '1..2'])('rejects invalid changed quantity %j', quantity => {
    expect(() => buildDmrCombinedBody('DR1', {}, rows, { 0: { Quantity: quantity } })).toThrow('valid quantity');
  });
  it('rejects missing changed-item identities instead of silently omitting them', () => {
    expect(() => buildDmrCombinedBody('DR1', {}, [{}], { 0: { Remarks: 'Edit' } })).toThrow('SAP item ID');
  });
  it('rejects duplicate changed-item identities', () => {
    expect(() => buildDmrCombinedBody('DR1', {}, [rows[0], rows[0]], { 0: { Remarks: 'A' }, 1: { Remarks: 'B' } })).toThrow('duplicate');
  });
});
