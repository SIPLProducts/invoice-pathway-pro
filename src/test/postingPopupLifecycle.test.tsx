import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { useState } from 'react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { ReceiptApprovalPanel } from '@/components/ReceiptApprovalPanel';
import { ReceiptPostingPanel } from '@/components/ReceiptPostingPanel';
import type { Approval } from '@/lib/receiptApprovals';
import { localSapDate } from '@/lib/sesPostRequest';

const mocks = vi.hoisted(() => ({ load: vi.fn(), execute: vi.fn(), approvalRead: vi.fn(), action: vi.fn(), mode: 'Automatic',
  api: { name: 'Post Mat Doc Against DMR', endpoint: '/sap/service/Gate/postGoodsReceipt', status: 'Active', method: 'POST' },
}));
const gateId = '2008260008';
const approval = { gate_id: gateId, plant_id: 'plant', receipt_type: 'DMR', status: 'Approved', round: 1, current_level: 1, role_ids: ['role'], approver_user_ids: ['person'] };
vi.mock('@/hooks/useApprovalPostingStatus', () => ({ useApprovalPostingStatus: () => ({ row: { gate_id: '2008260008', gate_status: 'OPEN' }, loading: false, error: '', actorAllowed: true }) }));
vi.mock('@/lib/auth', () => ({ useAuth: () => ({ can: () => true, user: { id: 'person' } }) }));
vi.mock('@/lib/receiptApprovals', async original => ({ ...await original<typeof import('@/lib/receiptApprovals')>(), receiptActorAllowed: async () => true, approvalAction: mocks.action }));
vi.mock('@/lib/sapApisStore', () => ({ useSapApis: () => [mocks.api] }));
vi.mock('@/lib/rbac', () => ({ fetchPlants: async () => [{ id: 'plant', code: '2008' }], fetchRoles: async () => [{ id: 'role', name: 'Approver' }] }));
vi.mock('@/hooks/useDmrPlants', () => ({ useDmrPlants: () => ({ loading: false, sourceError: '', refresh: vi.fn(), data: { rows: [{ GateId: '2008260008', Plant: '2008' }], rowKey: 'GateId', path: 'Plant', plants: [{ id: 'plant', code: '2008', status: 'active' }] } }) }));
vi.mock('@/integrations/supabase/client', () => ({ supabase: { from: (table: string) => {
  const chain = { select: () => chain, eq: () => chain, maybeSingle: () => table === 'receipt_approvals' ? mocks.approvalRead() : Promise.resolve({ data: table === 'receipt_records' ? { receipt_type: 'DMR' } : null, error: null }) };
  return chain;
} } }));
vi.mock('@/lib/receiptApprovers', () => ({ loadReceiptApprovers: async () => [], approverIdentityLabel: () => '0056 · Test approver', approvalLevelStatus: () => 'Approved' }));
vi.mock('@/lib/receiptUpdates', async () => { const { useEffect } = await import('react'); return {
  notifyReceiptUpdate: () => window.dispatchEvent(new Event('test-receipt-update')),
  useReceiptUpdates: (refresh: () => void) => useEffect(() => { window.addEventListener('test-receipt-update', refresh); return () => window.removeEventListener('test-receipt-update', refresh); }, [refresh]),
}; });
vi.mock('@/lib/approvalPostingConfig', () => ({ loadApprovalPostingConfigs: async () => ['GRN', 'SES'].map(posting_kind => ({ posting_kind, posting_mode: mocks.mode })) }));
vi.mock('@/lib/receiptPosting', async importOriginal => ({ ...await importOriginal<typeof import('@/lib/receiptPosting')>(), loadReceiptPostings: mocks.load }));
vi.mock('@/lib/sapPostingTransport', () => ({ executeSapPosting: mocks.execute }));
vi.mock('@/lib/receiptHistory', () => ({ recordReceiptEvent: vi.fn() }));
vi.mock('@/components/SapPostingHistory', () => ({ SapPostingHistory: () => null }));
vi.mock('@/components/PostedGrnCancelButton', () => ({ PostedGrnCancelButton: () => null }));
vi.mock('@/components/GrnCancellationButton', () => ({ GrnCancellationButton: () => null }));
vi.mock('sonner', () => ({ toast: { success: vi.fn(), warning: vi.fn(), error: vi.fn() } }));

function Host() {
  const [open, setOpen] = useState(true);
  return open ? <ReceiptApprovalPanel gateId={gateId} onClose={() => setOpen(false)} /> : <p>Review closed</p>;
}
beforeEach(() => { vi.clearAllMocks(); mocks.mode = 'Automatic'; mocks.api.name = 'Post Mat Doc Against DMR'; mocks.api.endpoint = '/sap/service/Gate/postGoodsReceipt'; mocks.approvalRead.mockResolvedValue({ data: approval, error: null }); });
afterEach(cleanup);

it('keeps a slow approval busy, blocks repeated decisions and reads back approval separately from Manual posting', async () => {
  mocks.mode = 'Manual'; mocks.load.mockResolvedValue([]);
  mocks.approvalRead.mockResolvedValue({ data: { ...approval, status: 'Pending' }, error: null });
  let finish: (() => void) | undefined;
  mocks.action.mockImplementation(() => new Promise<void>(resolve => { finish = resolve; }));
  render(<Host />);
  const button = await screen.findByRole('button', { name: 'Approve' });
  fireEvent.click(button); fireEvent.click(button);
  expect(button).toBeDisabled(); expect(button).toHaveAttribute('aria-busy', 'true');
  expect(screen.getByRole('button', { name: 'Close approval' })).toBeDisabled();
  expect(mocks.action).toHaveBeenCalledTimes(1);
  expect(mocks.action.mock.calls[0].slice(0, 2)).toEqual([gateId, 'approve']);
  mocks.approvalRead.mockResolvedValue({ data: approval, error: null });
  await act(async () => { finish?.(); });
  await waitFor(() => expect(screen.getByRole('button', { name: 'Close approval' })).toBeEnabled());
  expect(mocks.execute).not.toHaveBeenCalled();
});

it.each(['Automatic', 'Manual'])('%s GRN keeps its print form and parent through refresh, printing without dispatching a legacy SES job until explicit closure', async mode => {
  mocks.mode = mode;
  const jobs = ['GRN', 'SES'].map(kind => ({ id: kind, gate_id: gateId, kind, mode, state: kind === 'SES' && mode === 'Manual' ? 'Posted' : 'Prepared', updated_at: '1', approval_round: 1, api_name: mocks.api.name, endpoint: mocks.api.endpoint, documents: [], request_body: { PostingDate: localSapDate(), PerformanceDate: '2026-12-11', StorageLocations: '1:ST00', Quantities: '1:12' } }));
  mocks.load.mockImplementation(async () => jobs.map(row => ({ ...row })));
  let completeSes: (() => void) | undefined;
  mocks.execute.mockImplementation(async (_api, _gate, _body, job) => {
    if (job.kind === 'SES') await new Promise<void>(resolve => { completeSes = resolve; });
    const stored = jobs.find(row => row.kind === job.kind);
    if (stored) stored.state = 'Posted';
    return { ok: true, documents: job.kind === 'GRN' ? [{ MaterialDoc: '5000000077', MaterialDocYear: '2026' }] : [{ ServiceEntrySheet: '176' }], receiptSource: { childKey: '_Item', dmr: { GateId: gateId, InvoiceNo: 'INV', _Item: [{ ItemNo: '1', Material: 'M1', InvoiceQuantity: '12' }] } } };
  });
  const print = vi.spyOn(window, 'print').mockImplementation(() => {});
  render(<Host />);
  if (mode === 'Automatic') fireEvent.click(await screen.findByRole('button', { name: 'Auto post' }));
  if (mode === 'Manual') {
    fireEvent.click(await screen.findByRole('button', { name: 'Post prepared GRN' }));
    fireEvent.click(screen.getByRole('button', { name: 'Yes, post' }));
  }
  const paper = await screen.findByRole('dialog', { name: 'Goods Receipt Note' });
  expect(within(paper).getByText('5000000077 / 2026', { selector: 'p' })).toBeInTheDocument();
  fireEvent.click(within(paper).getByRole('button', { name: 'Print' }));
  expect(print).toHaveBeenCalledTimes(1);
  expect(paper).toBeInTheDocument();
  // Force the exact parent reload path that previously unmounted the print state.
  let finishRead: ((value: unknown) => void) | undefined;
  mocks.approvalRead.mockImplementationOnce(() => new Promise(resolve => { finishRead = resolve; }));
  act(() => window.dispatchEvent(new Event('test-receipt-update')));
  await screen.findByText('Loading approval…');
  expect(paper).toBeInTheDocument();
  expect(screen.queryByText('Review closed')).toBeNull();
  if (finishRead) await act(async () => finishRead?.({ data: approval, error: null }));
  expect(completeSes).toBeUndefined();
  await waitFor(() => expect(mocks.execute).toHaveBeenCalledTimes(1));
  // Explicit parent close is blocked while the paper is still open.
  const parent = screen.getAllByRole('dialog', { hidden: true }).find(dialog => dialog !== paper);
  if (!parent) throw new Error('Approval popup disappeared');
  expect(within(parent).getByText('Close approval')).toBeDisabled();
  fireEvent.keyDown(paper, { key: 'Escape' });
  expect(paper).toBeInTheDocument();
  fireEvent.click(within(paper).getByRole('button', { name: 'Cancel' }));
  await waitFor(() => expect(screen.queryByRole('dialog', { name: 'Goods Receipt Note' })).toBeNull());
  await waitFor(() => expect(screen.getByRole('button', { name: 'Close approval' })).toBeEnabled());
  expect(screen.getByRole('dialog', { name: `Receipt approval — ${gateId}` })).toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: 'Refresh' }));
  await waitFor(() => expect(screen.getByRole('button', { name: 'Refresh' })).toBeEnabled());
  expect(screen.queryByRole('dialog', { name: 'Goods Receipt Note' })).toBeNull();
  expect(mocks.execute).toHaveBeenCalledTimes(1);
  fireEvent.click(screen.getByRole('button', { name: 'Close approval' }));
  await screen.findByText('Review closed');
  print.mockRestore();
});

it.each(['Automatic', 'Manual'])('DSR %s posts only SES and cancellation never dispatches a SAP request', async mode => {
  mocks.mode = mode;
  mocks.api.name = 'Post Service Entry Sheet Against DMR';
  mocks.api.endpoint = '/sap/service/Gate/postServiceEntrySheet';
  const jobs = ['GRN', 'SES'].map(kind => ({ id: kind, gate_id: gateId, kind, mode, state: 'Prepared', updated_at: '1', approval_round: 1, api_name: mocks.api.name, endpoint: mocks.api.endpoint, documents: [], request_body: { PostingDate: localSapDate(), PerformanceDate: '2026-12-11' } }));
  mocks.load.mockImplementation(async () => jobs.map(row => ({ ...row })));
  mocks.execute.mockImplementation(async (_api, _gate, _body, job) => {
    const stored = jobs.find(row => row.kind === job.kind);
    if (stored) stored.state = 'Posted';
    return { ok: true, documents: [{ ServiceEntrySheet: '176' }] };
  });
  const dsr = { ...approval, receipt_type: 'DSR' } as Approval;
  render(<ReceiptPostingPanel gateId={gateId} approval={dsr} autoStart />);
  if (mode === 'Manual') {
    fireEvent.click(await screen.findByRole('button', { name: 'Post prepared SES' }));
    fireEvent.click(screen.getByRole('button', { name: 'Yes, post' }));
  }
  await waitFor(() => expect(mocks.execute).toHaveBeenCalledTimes(1));
  expect(mocks.execute).toHaveBeenCalledWith(mocks.api, gateId, { PostingDate: localSapDate(), PerformanceDate: '2026-12-11' }, expect.objectContaining({ kind: 'SES' }), mode === 'Automatic');
  fireEvent.mouseDown(screen.getByRole('tab', { name: 'Cancellation' }), { button: 0, ctrlKey: false });
  fireEvent.click(screen.getByRole('tab', { name: 'Cancellation' }));
  expect(screen.queryByRole('button', { name: /cancel.*(?:SES|GRN)/i })).toBeNull();
  await waitFor(() => expect(jobs.find(job => job.kind === 'SES')?.state).toBe('Posted'));
  expect(jobs.find(job => job.kind === 'GRN')?.state).toBe('Prepared');
  expect(dsr.status).toBe('Approved');
  expect(mocks.execute).toHaveBeenCalledTimes(1);
});
