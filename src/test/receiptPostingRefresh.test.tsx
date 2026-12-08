import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { ReceiptPostingPanel } from '@/components/ReceiptPostingPanel';
import type { Approval } from '@/lib/receiptApprovals';

const mocks = vi.hoisted(() => ({ load: vi.fn(), command: vi.fn(), execute: vi.fn(), read: vi.fn(), success: vi.fn(), warning: vi.fn(), error: vi.fn(), can: vi.fn(() => true),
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
vi.mock('@/components/SapPostingHistory', () => ({ SapPostingHistory: () => null }));
vi.mock('@/components/PostedGrnCancelButton', () => ({ PostedGrnCancelButton: () => null }));
vi.mock('@/components/GrnCancellationButton', () => ({ GrnCancellationButton: () => null }));
vi.mock('sonner', () => ({ toast: { success: mocks.success, warning: mocks.warning, error: mocks.error } }));

const approval = { gate_id: '2007260058', plant_id: '2007', receipt_type: 'DMR', status: 'Approved', round: 1, role_ids: ['Approver'] } as Approval;
const job = { id: 'job', gate_id: approval.gate_id, kind: 'GRN', mode: 'Automatic', state: 'Uncertain', updated_at: '1', approval_round: 1, documents: [], request_body: {} };
beforeEach(() => { vi.clearAllMocks(); mocks.can.mockReturnValue(true); mocks.load.mockResolvedValue([{ ...job }]); mocks.read.mockResolvedValue([{ gate_id: approval.gate_id }]); });
afterEach(cleanup);

it.each(['Uncertain', 'InFlight'])('refreshes %s without sending another SAP write or clearing the safety lock', async state => {
  mocks.load.mockResolvedValue([{ ...job, state }]);
  render(<ReceiptPostingPanel gateId={approval.gate_id} approval={approval} />);
  await waitFor(() => expect(mocks.load).toHaveBeenCalledTimes(1));
  fireEvent.click(screen.getByRole('button', { name: 'Refresh' }));
  await waitFor(() => expect(mocks.warning).toHaveBeenCalledTimes(1));
  expect(mocks.load).toHaveBeenCalledTimes(2);
  expect(mocks.command).not.toHaveBeenCalled();
  expect(mocks.execute).not.toHaveBeenCalled();
});

it('does not report success when refreshing the saved status fails', async () => {
  render(<ReceiptPostingPanel gateId={approval.gate_id} approval={approval} />);
  await waitFor(() => expect(mocks.load).toHaveBeenCalledTimes(1));
  mocks.load.mockRejectedValueOnce(new Error('Read unavailable'));
  fireEvent.click(screen.getByRole('button', { name: 'Refresh' }));
  await waitFor(() => expect(mocks.error).toHaveBeenCalledTimes(1));
  expect(mocks.success).not.toHaveBeenCalled();
  expect(mocks.execute).not.toHaveBeenCalled();
});

it('continues explicitly after verified NotPosted and never posts again on refresh', async () => {
  let current = { ...job };
  mocks.load.mockImplementation(async () => [{ ...current }]);
  mocks.command.mockImplementation(async () => { current = { ...current, state: 'Prepared', api_name: mocks.api.name, endpoint: mocks.api.endpoint, updated_at: '2' } as typeof current; return current; });
  mocks.execute.mockImplementation(async () => { current = { ...current, state: 'Posted', updated_at: '3' }; return { ok: true, documents: [{ material_doc: 'SAP-RETURNED-123' }] }; });
  render(<ReceiptPostingPanel gateId={approval.gate_id} approval={approval} />);
  await waitFor(() => expect(mocks.load).toHaveBeenCalledTimes(1));
  current = { ...current, state: 'NeedsPreparation', updated_at: 'verified' };
  fireEvent.click(screen.getByRole('button', { name: 'Refresh' }));
  await waitFor(() => expect(screen.getByRole('button', { name: 'Continue automatic posting' })).toBeEnabled());
  expect(mocks.execute).not.toHaveBeenCalled();
  fireEvent.click(screen.getByRole('button', { name: 'Continue automatic posting' }));
  await waitFor(() => expect(mocks.execute).toHaveBeenCalledTimes(1));
  await waitFor(() => expect(screen.getByRole('button', { name: 'Refresh' })).toBeEnabled());
  expect(mocks.command).toHaveBeenCalledTimes(1);
  fireEvent.click(screen.getByRole('button', { name: 'Refresh' }));
  await waitFor(() => expect(mocks.success).toHaveBeenCalled());
  expect(mocks.execute).toHaveBeenCalledTimes(1);
});

it('explicit continuation retries failed preparation but refresh cannot replay it', async () => {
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
  fireEvent.click(screen.getByRole('button', { name: 'Refresh' }));
  await waitFor(() => expect(mocks.load).toHaveBeenCalledTimes(2));
  expect(mocks.read).toHaveBeenCalledTimes(1);
  expect(mocks.execute).not.toHaveBeenCalled();
  fireEvent.click(screen.getByRole('button', { name: 'Continue automatic posting' }));
  await waitFor(() => expect(mocks.execute).toHaveBeenCalledTimes(1));
  expect(mocks.read).toHaveBeenCalledTimes(2);
  expect(mocks.command).toHaveBeenCalledTimes(1);
});

it.each(['Prepared', 'NeedsPreparation'])('refresh reads a newly available %s request without preparing or posting', async state => {
  render(<ReceiptPostingPanel gateId={approval.gate_id} approval={approval} />);
  await waitFor(() => expect(mocks.load).toHaveBeenCalledTimes(1));
  mocks.load.mockResolvedValue([{ ...job, state, api_name: mocks.api.name, endpoint: mocks.api.endpoint }]);
  fireEvent.click(screen.getByRole('button', { name: 'Refresh' }));
  await waitFor(() => expect(mocks.load).toHaveBeenCalledTimes(2));
  fireEvent.click(screen.getByRole('tab', { name: 'Cancellation' }));
  fireEvent.click(screen.getByRole('tab', { name: 'History' }));
  fireEvent.click(screen.getByRole('tab', { name: 'Posting' }));
  expect(mocks.command).not.toHaveBeenCalled();
  expect(mocks.execute).not.toHaveBeenCalled();
  expect(mocks.read).not.toHaveBeenCalled();
});

it('only an authorized administrator can record a checked SAP outcome', async () => {
  mocks.can.mockReturnValue(false);
  render(<ReceiptPostingPanel gateId={approval.gate_id} approval={approval} />);
  await waitFor(() => expect(mocks.load).toHaveBeenCalledTimes(1));
  expect(screen.queryByRole('button', { name: 'Record SAP outcome' })).toBeNull();
  expect(mocks.command).not.toHaveBeenCalled();
});

it('records an administrator checked NotPosted outcome before resuming exactly one automatic post', async () => {
  let current = { ...job };
  mocks.load.mockImplementation(async () => [{ ...current }]);
  mocks.command.mockImplementation(async (_gate, _kind, action, args) => {
    if (action === 'reconcile') {
      expect(args.documents).toEqual([]);
      expect(args.note).toBe('Checked in SAP: no document');
      current = { ...current, state: 'NeedsPreparation', updated_at: 'checked' };
    } else {
      current = { ...current, state: 'Prepared', api_name: mocks.api.name, endpoint: mocks.api.endpoint, updated_at: 'prepared' } as typeof current;
    }
    return current;
  });
  mocks.execute.mockImplementation(async () => { current = { ...current, state: 'Posted', updated_at: 'posted' }; return { ok: true, documents: [{ material_doc: '5000001833', material_doc_year: '2026' }] }; });
  render(<ReceiptPostingPanel gateId={approval.gate_id} approval={approval} />);
  fireEvent.click(await screen.findByRole('button', { name: 'Record SAP outcome' }));
  fireEvent.click(screen.getByRole('combobox', { name: 'Verified SAP outcome' }));
  fireEvent.click(screen.getByRole('option', { name: 'Not posted in SAP' }));
  fireEvent.change(screen.getByRole('textbox', { name: 'SAP verification reason' }), { target: { value: 'Checked in SAP: no document' } });
  fireEvent.click(screen.getByRole('button', { name: 'Confirm verified outcome' }));
  await waitFor(() => expect(mocks.execute).toHaveBeenCalledTimes(1));
  expect(mocks.command.mock.calls.map(call => call[2])).toEqual(['reconcile', 'prepare']);
  await waitFor(() => expect(screen.getByRole('button', { name: 'Refresh' })).toBeEnabled());
  fireEvent.click(screen.getByRole('button', { name: 'Refresh' }));
  fireEvent.click(screen.getByRole('tab', { name: 'History' }));
  expect(mocks.execute).toHaveBeenCalledTimes(1);
});
