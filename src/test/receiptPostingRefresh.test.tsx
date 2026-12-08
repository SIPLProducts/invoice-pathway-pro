import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { ReceiptPostingPanel } from '@/components/ReceiptPostingPanel';
import type { Approval } from '@/lib/receiptApprovals';

const mocks = vi.hoisted(() => ({ load: vi.fn(), command: vi.fn(), execute: vi.fn(), read: vi.fn(), success: vi.fn(), warning: vi.fn(), error: vi.fn(), can: () => true,
  api: { name: 'Post Mat Doc Against DMR', endpoint: '/sap/service/Gate/postGoodsReceipt', status: 'Active', method: 'POST' },
}));
vi.mock('@/lib/auth', () => ({ useAuth: () => ({ can: mocks.can }) }));
vi.mock('@/lib/sapApisStore', () => ({ useSapApis: () => [mocks.api] }));
vi.mock('@/integrations/supabase/client', () => ({ supabase: { from: () => ({ select: () => ({ eq: () => ({ eq: () => ({ maybeSingle: async () => ({ data: { posting_kind: 'GRN', posting_mode: 'Automatic' }, error: null }) }) }) }) }) } }));
vi.mock('@/lib/receiptPosting', async importOriginal => ({ ...await importOriginal<typeof import('@/lib/receiptPosting')>(), loadReceiptPostings: mocks.load, postingCommand: mocks.command }));
vi.mock('@/lib/approvalSapPosting', async importOriginal => ({ ...await importOriginal<typeof import('@/lib/approvalSapPosting')>(), approvalSapApis: () => ({ api: mocks.api, reader: { rowKey: 'gate_id' } }), approvalSapBody: () => ({ PostingDate: '2026-12-08' }) }));
vi.mock('@/lib/sapPostingTransport', () => ({ executeSapPosting: mocks.execute }));
vi.mock('@/lib/sapConfiguredRead', () => ({ readSapConfigured: mocks.read }));
vi.mock('@/lib/sapApiSchemas', () => ({ buildSchemaFromApi: () => ({}) }));
vi.mock('@/lib/grnGateData', () => ({ grnGateReadPath: () => '/gate', findGrnGate: (rows: unknown[]) => rows[0] }));
vi.mock('@/lib/receiptHistory', () => ({ recordReceiptEvent: vi.fn() }));
vi.mock('@/lib/receiptUpdates', () => ({ useReceiptUpdates: () => {}, notifyReceiptUpdate: vi.fn() }));
vi.mock('@/lib/approvalGrnReceipt', () => ({ approvalGrnReceipt: () => null }));
vi.mock('@/components/PostedGrnCancelButton', () => ({ PostedGrnCancelButton: () => null }));
vi.mock('@/components/GrnCancellationButton', () => ({ GrnCancellationButton: () => null }));
vi.mock('sonner', () => ({ toast: { success: mocks.success, warning: mocks.warning, error: mocks.error } }));

const approval = { gate_id: '2007260058', plant_id: '2007', receipt_type: 'DMR', status: 'Approved', round: 1, role_ids: ['Approver'] } as Approval;
const job = { id: 'job', gate_id: approval.gate_id, kind: 'GRN', mode: 'Automatic', state: 'Uncertain', updated_at: '1', approval_round: 1, documents: [], request_body: {} };
beforeEach(() => { vi.clearAllMocks(); mocks.load.mockResolvedValue([{ ...job }]); mocks.read.mockResolvedValue([{ gate_id: approval.gate_id }]); });
afterEach(cleanup);

it.each(['Uncertain', 'InFlight'])('refreshes %s without sending another SAP write or clearing the safety lock', async state => {
  mocks.load.mockResolvedValue([{ ...job, state }]);
  render(<ReceiptPostingPanel gateId={approval.gate_id} approval={approval} />);
  await waitFor(() => expect(mocks.load).toHaveBeenCalledTimes(1));
  fireEvent.click(screen.getByRole('button', { name: 'Refresh SAP posting status' }));
  await waitFor(() => expect(mocks.warning).toHaveBeenCalledTimes(1));
  expect(mocks.load).toHaveBeenCalledTimes(2);
  expect(mocks.command).not.toHaveBeenCalled();
  expect(mocks.execute).not.toHaveBeenCalled();
});

it('does not report success when refreshing the saved status fails', async () => {
  render(<ReceiptPostingPanel gateId={approval.gate_id} approval={approval} />);
  await waitFor(() => expect(mocks.load).toHaveBeenCalledTimes(1));
  mocks.load.mockRejectedValueOnce(new Error('Read unavailable'));
  fireEvent.click(screen.getByRole('button', { name: 'Refresh SAP posting status' }));
  await waitFor(() => expect(mocks.error).toHaveBeenCalledTimes(1));
  expect(mocks.success).not.toHaveBeenCalled();
  expect(mocks.execute).not.toHaveBeenCalled();
});

it('resumes after verified NotPosted and never posts again on a second refresh', async () => {
  let current = { ...job };
  mocks.load.mockImplementation(async () => [{ ...current }]);
  mocks.command.mockImplementation(async () => { current = { ...current, state: 'Prepared', api_name: mocks.api.name, endpoint: mocks.api.endpoint, updated_at: '2' } as typeof current; return current; });
  mocks.execute.mockImplementation(async () => { current = { ...current, state: 'Posted', updated_at: '3' }; return { ok: true, documents: [{ material_doc: 'SAP-RETURNED-123' }] }; });
  render(<ReceiptPostingPanel gateId={approval.gate_id} approval={approval} />);
  await waitFor(() => expect(mocks.load).toHaveBeenCalledTimes(1));
  current = { ...current, state: 'NeedsPreparation', updated_at: 'verified' };
  fireEvent.click(screen.getByRole('button', { name: 'Refresh SAP posting status' }));
  await waitFor(() => expect(mocks.execute).toHaveBeenCalledTimes(1));
  await waitFor(() => expect(screen.getByRole('button', { name: 'Refresh SAP posting status' })).toBeEnabled());
  expect(mocks.command).toHaveBeenCalledTimes(1);
  fireEvent.click(screen.getByRole('button', { name: 'Refresh SAP posting status' }));
  await waitFor(() => expect(mocks.success).toHaveBeenCalled());
  expect(mocks.execute).toHaveBeenCalledTimes(1);
});

it('refresh can retry failed read-only preparation but cannot replay a sent posting', async () => {
  let current = { ...job, state: 'NeedsPreparation' };
  mocks.load.mockImplementation(async () => [{ ...current }]);
  mocks.read.mockRejectedValueOnce(new Error('DMR read temporarily unavailable'));
  mocks.command.mockImplementation(async () => {
    current = { ...current, state: 'Prepared', api_name: mocks.api.name, endpoint: mocks.api.endpoint, updated_at: '2' } as typeof current;
    return current;
  });
  mocks.execute.mockImplementation(async () => {
    current = { ...current, state: 'Posted', updated_at: '3' };
    return { ok: true, documents: [{ material_doc: 'SAP-RETURNED-123' }] };
  });
  render(<ReceiptPostingPanel gateId={approval.gate_id} approval={approval} />);
  await waitFor(() => expect(mocks.read).toHaveBeenCalledTimes(1));
  expect(mocks.execute).not.toHaveBeenCalled();
  fireEvent.click(screen.getByRole('button', { name: 'Refresh SAP posting status' }));
  await waitFor(() => expect(mocks.execute).toHaveBeenCalledTimes(1));
  expect(mocks.read).toHaveBeenCalledTimes(2);
  expect(mocks.command).toHaveBeenCalledTimes(1);
});