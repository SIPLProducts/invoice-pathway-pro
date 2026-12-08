import { describe, expect, it } from 'vitest';
import { buildGrnReprint, canReprintGrn } from './grnReprint';

const dmr = { receipt_type: 'DMR', GateId: '00017', GateStatus: 'GR POSTED', InvoiceDate: '2026-12-05',
  _Item: [{ ItemNo: '20', Material: 'M20', InvoiceQuantity: '12', AcceptedQuantity: '9', StorageLocation: 'OLD' },
    { ItemNo: '10', Material: 'M10', InvoiceQuantity: '5', AcceptedQuantity: '4' }] };
const doc = { GateId: '00017', MaterialDoc: '000500', MaterialDocYear: '2026', PostingDate: '2026-12-06' };
const posting = { state: 'Posted', documents: [{ material_doc: '000500', material_doc_year: '2026' }],
  request_body: { PostingDate: '2026-12-06', Quantities: '1:8.5,2:3', StorageLocations: '1:ST01,2:ST02' } };
describe('ALL DMR GRN reprint', () => {
  it('offers lookup for a posted DMR without a document in the DMR list', () => expect(canReprintGrn(dmr)).toBe(true));
  it('excludes cancelled, unposted and non-DMR receipts', () => {
    for (const row of [{ ...dmr, GateStatus: 'CANCELLED' }, { ...dmr, GateStatus: 'OPEN' }, { ...dmr, receipt_type: 'DSR' }]) expect(canReprintGrn(row)).toBe(false);
  });
  it('uses real SAP reference/date and saved submitted quantities/prefixes in out-of-order DMR rows', () => {
    const receipt = buildGrnReprint(dmr, '00017', '_Item', [doc, { ...doc, MaterialDocItem: '2' }], [posting]);
    expect(receipt.references).toEqual(['000500 / 2026']);
    expect(receipt.fields.postingDate).toBe('06-12-2026');
    expect(receipt.items).toMatchObject([{ material: 'M20', invoiceQty: '12', acceptedQty: '8.5', storage: 'ST01' }, { material: 'M10', acceptedQty: '3', storage: 'ST02' }]);
    expect(dmr._Item[0].ItemNo).toBe('20');
  });
  it('never uses request values for another document or year', () => {
    const receipt = buildGrnReprint(dmr, '00017', '_Item', [doc], [{ ...posting, documents: [{ material_doc: '000500', material_doc_year: '2025' }] }]);
    expect(receipt.items[0].acceptedQty).toBe('9');
    expect(receipt.items[0].storage).toBe('OLD');
  });
  it('matches actual SAP item prefixes by item number rather than serialized order', () => {
    const receipt = buildGrnReprint(dmr, '00017', '_Item', [doc], [{ ...posting, request_body: {
      Quantities: '10:3,20:8.5', StorageLocations: '10:ST02,20:ST01',
    } }]);
    expect(receipt.items).toMatchObject([{ material: 'M20', acceptedQty: '8.5', storage: 'ST01' }, { material: 'M10', acceptedQty: '3', storage: 'ST02' }]);
  });
  it('blocks missing, wrong-Gate, cancelled and ambiguous SAP documents', () => {
    for (const docs of [[], [{ ...doc, GateId: '17' }], [{ ...doc, CancelRefDoc: '500002' }], [doc, { ...doc, MaterialDoc: '500003' }]]) expect(() => buildGrnReprint(dmr, '00017', '_Item', docs, [])).toThrow();
  });
  it('blocks missing DMR items and mismatched posted item counts', () => {
    expect(() => buildGrnReprint({ ...dmr, _Item: [] }, '00017', '_Item', [doc], [])).toThrow(/line items/);
    expect(() => buildGrnReprint(dmr, '00017', '_Item', [doc], [{ ...posting, request_body: { StorageLocations: '1:ST01' } }])).toThrow(/item count/);
  });
});