import { describe, expect, it } from 'vitest';
import { approvalGrnBody, approvalGrnApis, needsApprovalGrnPreparation } from './approvalGrnPosting';
import type { Approval } from './receiptApprovals';
import type { Posting } from './receiptPosting';
import type { SapApi } from './sapApisStore';
const approved = { status: 'Approved', round: 2 } as Approval;
const config = { posting_kind: 'GRN', posting_mode: 'Automatic' };
const action = { name: 'Post Mat Doc Against DMR', method: 'POST', status: 'Active', endpoint: "/sap/service/0001/GateHeader('{gate_id}')/postGoodsReceipt" } as SapApi;
const dmr = { ReceivedDate: '2026-12-06', InvoiceDate: '2026-12-05', InvoiceNo: 'REAL-89', ReceivedBy: 'ACTUAL USER', Items: [{ ItemNo: '20', Quantity: '12.5', StorageLocation: 'S002', UnloadingPoint: 'G2' }, { ItemNo: '10', Quantity: '400', StorageLocation: 'S001', UnloadingPoint: 'G1' }] };
describe('Row approval automatic GRN', () => {
  it('prepares only final-approved automatic GRN configurations', () => {
    expect(needsApprovalGrnPreparation(approved, config, [])).toBe(true);
    expect(needsApprovalGrnPreparation({ ...approved, status: 'Pending' }, config, [])).toBe(false);
    expect(needsApprovalGrnPreparation({ ...approved, status: 'Rejected' }, config, [])).toBe(false);
    expect(needsApprovalGrnPreparation(approved, { ...config, posting_mode: 'Manual' }, [])).toBe(false);
    expect(needsApprovalGrnPreparation(approved, { ...config, posting_kind: 'SES' }, [])).toBe(false);
  });
  it.each(['Posted', 'Uncertain', 'InFlight'])('never prepares a duplicate or uncertain %s job', state => {
    expect(needsApprovalGrnPreparation(approved, config, [{ kind: 'GRN', state, approval_round: 1 } as Posting])).toBe(false);
  });
  it('preserves current prepared payload and permits preparation after resubmission', () => {
    const job = { kind: 'GRN', state: 'Prepared', approval_round: 2 } as Posting;
    expect(needsApprovalGrnPreparation(approved, config, [job])).toBe(false);
    expect(needsApprovalGrnPreparation({ ...approved, round: 3 }, config, [job])).toBe(true);
  });
  it('never auto-reposts a cancelled GRN in its old approved round', () => {
    const job = { kind: 'GRN', state: 'Cancelled', verified_cancellation: [{}], cancelled_approval_round: 2 } as Posting;
    expect(needsApprovalGrnPreparation(approved, config, [job])).toBe(false);
    expect(needsApprovalGrnPreparation({ ...approved, round: 3 }, config, [job])).toBe(true);
    expect(needsApprovalGrnPreparation({ ...approved, round: 3, status: 'Pending' }, config, [job])).toBe(false);
  });
  it('never uses unverified cancellation as permission to auto-post', () => {
    expect(needsApprovalGrnPreparation(approved, config, [{ kind: 'GRN', state: 'Cancelled', verified_cancellation: null } as Posting])).toBe(false);
  });
  it('sends the exact seven DMR-derived fields, received date and original item order', () => {
    expect(approvalGrnBody(action, dmr, 'Items')).toEqual({ PostingDate: '2026-12-06', DocumentDate: '2026-12-05', DeliveryNote: 'REAL-89', ReceivedBy: 'ACTUAL USER', StorageLocations: '20:S002,10:S001', UnloadingPoints: '20:G2,10:G1', Quantities: '20:12.5,10:400' });
  });
  it('blocks missing received date rather than using today', () => {
    expect(() => approvalGrnBody(action, { ...dmr, ReceivedDate: '' }, 'Items')).toThrow('Posting Date');
  });
  it('blocks missing DMR quantities rather than substituting samples', () => {
    expect(() => approvalGrnBody(action, { ...dmr, Items: [{ ItemNo: '10', Quantity: '', StorageLocation: 'S001', UnloadingPoint: 'G1' }] }, 'Items')).toThrow('Quantity');
  });
  it('preserves explicit configured JSON unchanged', () => {
    const body = { PostingDate: '2026-01-01', DeliveryNote: 'EXACT' };
    expect(approvalGrnBody({ ...action, requestPayloadSource: 'configured', requestPayloadJson: JSON.stringify(body) }, dmr, 'Items')).toEqual(body);
  });
  it('requires a same-service configured reader and rejects ambiguous action fallback', () => {
    const reader = { name: 'Get DMR List', status: 'Active', method: 'GET', endpoint: '/sap/service/0001/GateHeader' } as SapApi;
    expect(approvalGrnApis([action, reader])).toEqual({ api: action, reader });
    expect(() => approvalGrnApis([action, { ...reader, endpoint: '/sap/other/0001/GateHeader' }])).toThrow('DMR list');
    expect(() => approvalGrnApis([{ ...action, name: 'Other A' }, { ...action, name: 'Other B' }, reader])).toThrow('unambiguous');
  });
});
