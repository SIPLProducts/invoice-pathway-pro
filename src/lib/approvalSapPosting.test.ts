import { describe, expect, it } from 'vitest';
import { automaticApprovalTarget, automaticApprovalTargets, needsApprovalSapPreparation, approvalSapApis, approvalSapBody, savedSesPerformanceDate } from './approvalSapPosting';
import type { Approval } from './receiptApprovals';
import type { Posting } from './receiptPosting';
import type { SapApi } from './sapApisStore';

const approved = { gate_id: 'OLD-1', plant_id: '1000', receipt_type: 'DMR', status: 'Approved', round: 2 } as Approval;
const config = { posting_kind: 'GRN', posting_mode: 'Automatic' };
const action = { name: 'Post Service Entry Sheet Against DMR', method: 'POST', status: 'Active', endpoint: "/sap/service/0001/GateHeader('{gate_id}')/postServiceEntrySheet" } as SapApi;
const reader = { name: 'Get DMR List', method: 'GET', status: 'Active', endpoint: '/sap/service/0001/GateHeader' } as SapApi;

describe('Configured automatic SAP posting', () => {
  it('explicit Automatic choice overrides the legacy summary',()=>{
    expect(automaticApprovalTarget(approved,{...config,automatic_enabled:false})).toBeNull();
    expect(automaticApprovalTarget(approved,{...config,posting_mode:'Manual',manual_enabled:false,automatic_enabled:true})).toBe('GRN');
  });
  it('restricts DMR automatic posting to GRN even with legacy SES settings', () => {
    expect(automaticApprovalTargets(approved, [config, { posting_kind: 'SES', posting_mode: 'Automatic' }])).toEqual(['GRN']);
  });
  it('does not automatically run a manual SES row beside automatic GRN', () => {
    expect(automaticApprovalTargets(approved, [config, { posting_kind: 'SES', posting_mode: 'Manual' }])).toEqual(['GRN']);
  });
  it('waits for final approval for both targets', () => {
    expect(automaticApprovalTargets({ ...approved, status: 'Pending' }, [config, { posting_kind: 'SES', posting_mode: 'Automatic' }])).toEqual([]);
  });
  it.each(['1000', '2007', '3000'].flatMap(plant => ['DMR', 'DSR', 'DER'].flatMap(type => ['2020-01-01', '2026-12-08'].map(date => [plant, type, date]))))('plant %s type %s created %s uses its current configuration', (plant, type, date) => {
    const approval = { ...approved, plant_id: plant, receipt_type: type, created_at: date };
    expect(automaticApprovalTarget(approval, config)).toBe(type === 'DSR' ? null : 'GRN');
    expect(automaticApprovalTarget(approval, { ...config, posting_kind: 'SES' })).toBe(type === 'DMR' ? null : 'SES');
    expect(needsApprovalSapPreparation(approval, config, [])).toBe(type !== 'DSR');
  });
  it.each(['Pending', 'Rejected'])('does not prepare before final approval: %s', status => {
    expect(needsApprovalSapPreparation({ ...approved, status }, config, [])).toBe(false);
  });
  it('does not post Manual or None configurations', () => {
    expect(automaticApprovalTarget(approved, { ...config, posting_mode: 'Manual' })).toBeNull();
    expect(automaticApprovalTarget(approved, { ...config, posting_kind: 'None' })).toBeNull();
  });
  it.each(['GRN', 'SES'])('adopts a safely prepared manual %s request under current Automatic settings', kind => {
    const job = { kind, mode: 'Manual', state: 'Prepared', approval_round: 2 } as Posting;
    expect(needsApprovalSapPreparation({ ...approved, receipt_type: kind === 'SES' ? 'DSR' : 'DMR' }, { ...config, posting_kind: kind }, [job])).toBe(true);
    expect(needsApprovalSapPreparation({ ...approved, receipt_type: kind === 'SES' ? 'DSR' : 'DMR' }, { ...config, posting_kind: kind }, [{ ...job, mode: 'Automatic' }])).toBe(false);
  });
  it.each(['Posted', 'Uncertain', 'InFlight'])('never reprepares a %s request', state => {
    expect(needsApprovalSapPreparation(approved, config, [{ kind: 'GRN', state } as Posting])).toBe(false);
  });
  it('requires verified cancellation and a newer approval round', () => {
    const job = { kind: 'GRN', state: 'Cancelled', verified_cancellation: [{}], cancelled_approval_round: 2 } as Posting;
    expect(needsApprovalSapPreparation(approved, config, [job])).toBe(false);
    expect(needsApprovalSapPreparation({ ...approved, round: 3 }, config, [job])).toBe(true);
    expect(needsApprovalSapPreparation({ ...approved, round: 3 }, config, [{ ...job, verified_cancellation: null }])).toBe(false);
  });
  it('builds exactly current PostingDate and selected shared PerformanceDate for SES', () => {
    expect(approvalSapBody('SES', action, { Items: [{ ItemNo: '10' }, { ItemNo: '20' }] }, 'Items', '2026-11-28', new Date(2026, 11, 8, 11))).toEqual({ PostingDate: '2026-12-08', PerformanceDate: '2026-11-28' });
  });
  it('accepts expanded SAP results without inventing lines', () => {
    expect(approvalSapBody('SES', action, { Items: { results: [{ ItemNo: '10' }] } }, 'Items', '2026-11-28', new Date(2026, 11, 8))).toEqual({ PostingDate: '2026-12-08', PerformanceDate: '2026-11-28' });
    expect(() => approvalSapBody('SES', action, { Items: [] }, 'Items', '2026-11-28')).toThrow('line item');
  });
  it.each(['', '2026-02-30', 'sample'])('blocks invalid or missing performance date %s', date => {
    expect(() => approvalSapBody('SES', action, { Items: [{}] }, 'Items', date)).toThrow('Performance Date');
  });
  it('uses only previously submitted PerformanceDate, not a template', () => {
    expect(savedSesPerformanceDate([{ kind: 'SES', request_body: { PostingDate: '2020-01-01', PerformanceDate: '2026-11-28' } }])).toBe('2026-11-28');
    expect(savedSesPerformanceDate([])).toBe('');
  });
  it('resolves SES from configured actions and rejects other-service readers', () => {
    expect(approvalSapApis([action, reader], 'SES')).toEqual({ api: action, reader });
    expect(() => approvalSapApis([action, { ...reader, endpoint: '/sap/other/0001/GateHeader' }], 'SES')).toThrow('DMR list');
    expect(() => approvalSapApis([{ ...action, name: 'A' }, { ...action, name: 'B' }, reader], 'SES')).toThrow('unambiguous');
  });
});