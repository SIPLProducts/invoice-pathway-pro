import { describe, expect, it } from 'vitest';
import { approvalGrnReceipt } from './approvalGrnReceipt';
import type { GrnPostResult } from './sapPostingTransport';

const request = { PostingDate: '2026-12-07', DocumentDate: '2026-12-06', DeliveryNote: 'INV-77',
  StorageLocations: '1:ST00,2:ST01', Quantities: '1:12.5,2:30' };
const result: GrnPostResult = { ok: true, documents: [{ MaterialDoc: '5000000077', MaterialDocYear: '2026' }],
  receiptSource: { childKey: '_Item', dmr: { GateId: '2007260077', InvoiceNo: 'INV-77', VendorName: 'Vendor',
    _Item: [{ ItemNo: '30', Material: 'M30', InvoiceQuantity: '15', AcceptedQuantity: '99' },
      { ItemNo: '10', Material: 'M10', InvoiceQuantity: '35', AcceptedQuantity: '99' }] } } };

describe('approval GRN receipt', () => {
  it('opens for successful new automatic and manual GRNs, not SES, failure or preparation', () => {
    expect(approvalGrnReceipt('2007260077', 'GRN', true, request, result)).not.toBeNull();
    expect(approvalGrnReceipt('2007260077', 'GRN', false, request, result)?.references).toEqual(['5000000077 / 2026']);
    expect(approvalGrnReceipt('2007260077', 'SES', true, request, result)).toBeNull();
    expect(approvalGrnReceipt('2007260077', 'GRN', true, request, { ...result, ok: false })).toBeNull();
    expect(approvalGrnReceipt('2007260077', 'GRN', true, request, { ...result, prepared: true })).toBeNull();
  });
  it('uses SAP returned number/year and the exact posted dates and invoice', () => {
    const receipt = approvalGrnReceipt('2007260077', 'GRN', true, request, result);
    expect(receipt?.references).toEqual(['5000000077 / 2026']);
    expect(receipt?.fields).toMatchObject({ postingDate: '07-12-2026', documentDate: '06-12-2026', invoice: 'INV-77', dmr: '2007260077' });
  });
  it('pairs sequential posted prefixes with out-of-order SAP items, without substituting quantities', () => {
    expect(approvalGrnReceipt('2007260077', 'GRN', true, request, result)?.items).toEqual([
      expect.objectContaining({ material: 'M30', invoiceQty: '15', acceptedQty: '12.5', storage: 'ST00' }),
      expect.objectContaining({ material: 'M10', invoiceQty: '35', acceptedQty: '30', storage: 'ST01' }),
    ]);
  });
  it('matches actual item numbers independently of submitted order', () => {
    const body = { ...request, StorageLocations: '10:ST01,30:ST00', Quantities: '10:30,30:12.5' };
    expect(approvalGrnReceipt('2007260077', 'GRN', true, body, result)?.items.map(item => [item.material, item.acceptedQty, item.storage]))
      .toEqual([['M30', '12.5', 'ST00'], ['M10', '30', 'ST01']]);
  });
  it('never creates a document number when SAP omits one or returns zero', () => {
    expect(() => approvalGrnReceipt('2007260077', 'GRN', true, request, { ...result, documents: [] })).toThrow('Material Document');
    expect(() => approvalGrnReceipt('2007260077', 'GRN', true, request, { ...result, documents: [{ material_doc: '0' }] })).toThrow('Material Document');
  });
  it('fails only print preparation for unavailable DMR details or mismatched item counts', () => {
    expect(() => approvalGrnReceipt('2007260077', 'GRN', true, request, { ...result, receiptSource: undefined })).toThrow('DMR details');
    expect(() => approvalGrnReceipt('2007260077', 'GRN', true, { ...request, StorageLocations: '1:ST00' }, result)).toThrow('numbering');
    expect(result.ok).toBe(true);
  });
  it('produces a snapshot that survives clearing the source', () => {
    const copy = structuredClone(result);
    const receipt = approvalGrnReceipt('2007260077', 'GRN', true, request, copy);
    if (copy.receiptSource) copy.receiptSource.dmr._Item = [];
    expect(receipt?.items).toHaveLength(2);
    expect(receipt?.references).toEqual(['5000000077 / 2026']);
  });
});