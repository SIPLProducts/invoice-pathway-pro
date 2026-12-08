import { describe, expect, it } from 'vitest';
import { buildGrnReprint, canReprintGrn, selectGrnReprintDocument } from './grnReprint';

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
  it('never falls back to another document or year when the latest successful reference cannot be verified', () => {
    expect(() => buildGrnReprint(dmr, '00017', '_Item', [doc], [{ ...posting, documents: [{ material_doc: '000500', material_doc_year: '2025' }] }])).toThrow(/latest posted/);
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
  it('offers Reprint for GR POSTED', () => expect(canReprintGrn({ ...dmr, GateStatus: 'GR POSTED' })).toBe(true));
  it('offers Reprint for SES POSTED without inventing a Material Document from an SES number', () => {
    expect(canReprintGrn({ ...dmr, GateStatus: 'SES POSTED' })).toBe(true);
    expect(() => buildGrnReprint({ ...dmr, GateStatus: 'SES POSTED' }, '00017', '_Item', [{ GateId: '00017', ServiceEntrySheet: '123' }], [])).toThrow(/no active/);
  });
  it('hides Reprint for cancelled statuses even when an old document remains', () => {
    for (const GateStatus of ['CANCELLED', 'GR CANCELLED', 'SES CANCELLED']) expect(canReprintGrn({ ...dmr, GateStatus, MaterialDoc: '5000001837' })).toBe(false);
  });
  it('hides Reprint for blank status even when an old document remains', () => expect(canReprintGrn({ ...dmr, GateStatus: ' ', MaterialDoc: '5000001837' })).toBe(false));
  it('hides Reprint for open and other statuses even when an old document remains', () => {
    for (const GateStatus of ['OPEN', 'Pending', 'Approved']) expect(canReprintGrn({ ...dmr, GateStatus, MaterialDoc: '5000001837' })).toBe(false);
  });
  it('normalizes status casing and repeated whitespace without changing SAP data', () => {
    const row = { ...dmr, GateStatus: '  ses   posted  ' };
    expect(canReprintGrn(row)).toBe(true);
    expect(row.GateStatus).toBe('  ses   posted  ');
  });
  const liveGate = '2007260079';
  const original = (material: string) => ({ GateId: liveGate, MaterialDoc: material, MaterialDocYear: '2026', CancelRefDoc: '', CancelRefYear: '0' });
  const reversal = (material: string, cancelled: string) => ({ ...original(material), CancelRefDoc: cancelled, CancelRefYear: '2026' });
  const current = { ...posting, documents: [{ material_doc: '5000001844', material_doc_year: '2026' }], updated_at: '2026-12-08T07:27:42Z' };
  it('reprints the latest SAP-confirmed document after multiple real cancellation/repost cycles', () => {
    const rows = [original('5000001837'), reversal('5000001838', '5000001837'), original('5000001839'), reversal('5000001842', '5000001839'), original('5000001844')].flatMap(row => [{ ...row, MaterialDocItem: '1' }, { ...row, MaterialDocItem: '2' }]);
    const before = JSON.stringify(rows);
    const receipt = buildGrnReprint({ ...dmr, GateId: liveGate }, liveGate, '_Item', rows, [current]);
    expect(receipt.references).toEqual(['5000001844 / 2026']);
    expect(receipt.items).toMatchObject([{ acceptedQty: '8.5', storage: 'ST01' }, { acceptedQty: '3', storage: 'ST02' }]);
    expect(JSON.stringify(rows)).toBe(before);
    expect(selectGrnReprintDocument(liveGate, rows, []).document.MaterialDoc).toBe('5000001844');
  });
  it('uses the latest successful saved posting, not the highest document number or entered Posting Date', () => {
    const older = { ...current, updated_at: '2026-12-07T10:00:00Z', documents: [{ material_doc: '9999999999', material_doc_year: '2026' }], request_body: { PostingDate: '2099-12-31', Quantities: '1:99,2:99' } };
    const selected = selectGrnReprintDocument(liveGate, [original('9999999999'), original('5000001844')], [older, current]);
    expect(selected.document.MaterialDoc).toBe('5000001844');
    expect(selected.posting?.request_body).toBe(current.request_body);
  });
  it('does not fall back to an older active document when the latest reference is missing or cancelled', () => {
    for (const rows of [[original('5000001839')], [original('5000001839'), original('5000001844'), reversal('5000001845', '5000001844')]]) expect(() => selectGrnReprintDocument(liveGate, rows, [current])).toThrow(/latest posted/);
  });
  it('blocks ambiguous active documents without a saved latest reference', () => expect(() => selectGrnReprintDocument(liveGate, [original('5000001839'), original('5000001844')], [])).toThrow(/multiple active/));
  it('does not guess when multiple saved postings have missing or tied timestamps', () => {
    for (const postings of [[current, current], [posting, current]]) expect(() => selectGrnReprintDocument(liveGate, [original('5000001844')], postings)).toThrow(/latest/);
  });
  it('matches cancellation years exactly', () => {
    const rows = [original('5000001844'), { ...reversal('5000001845', '5000001844'), CancelRefYear: '2025' }];
    expect(selectGrnReprintDocument(liveGate, rows, [current]).document.MaterialDoc).toBe('5000001844');
  });
  it('ignores documents and reversals belonging to another exact Gate', () => {
    const rows = [original('5000001844'), { ...reversal('5000001845', '5000001844'), GateId: '2007260078' }];
    expect(selectGrnReprintDocument(liveGate, rows, [current]).document.MaterialDoc).toBe('5000001844');
  });
  it('blocks incomplete or conflicting cancellation evidence and reversal-of-reversal chains', () => {
    for (const rows of [
      [{ ...original('5000001844'), MaterialDocYear: '0' }],
      [original('5000001844'), { ...reversal('5000001845', '5000001844'), CancelRefYear: '0' }],
      [original('5000001844'), reversal('5000001844', '5000001839')],
      [original('5000001844'), reversal('5000001845', '5000001844'), reversal('5000001846', '5000001844')],
      [original('5000001844'), reversal('5000001845', '5000001844'), reversal('5000001846', '5000001845')],
    ]) expect(() => selectGrnReprintDocument(liveGate, rows, [current])).toThrow();
  });
});