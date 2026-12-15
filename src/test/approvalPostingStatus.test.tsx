import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { ReceiptPostingPanel } from '@/components/ReceiptPostingPanel';
import type { Approval } from '@/lib/receiptApprovals';

const mocks = vi.hoisted(() => ({ configs: [{ posting_kind: 'GRN', posting_mode: 'Manual' }], jobs: [] as Record<string, unknown>[], live: { row: { GateId: '2007260151', GateStatus: 'OPEN' } as Record<string, unknown> | null, childKey: 'Lines', loading: false, error: '', actorAllowed: true }, command: vi.fn(), execute: vi.fn(), can: vi.fn(() => true), read: vi.fn() }));
const api = { name: 'Post Mat Doc Against DMR', endpoint: '/sap/service/0001/Headers/postGoodsReceipt', status: 'Active', method: 'POST' };
vi.mock('@/lib/auth', () => ({ useAuth: () => ({ can: mocks.can }) }));
vi.mock('@/lib/sapApisStore', () => ({ useSapApis: () => [api] }));
vi.mock('@/hooks/useApprovalPostingStatus', () => ({ useApprovalPostingStatus: () => mocks.live }));
vi.mock('@/lib/approvalPostingConfig', () => ({ loadApprovalPostingConfigs: async () => mocks.configs }));
vi.mock('@/lib/receiptPosting', async original => ({ ...await original<typeof import('@/lib/receiptPosting')>(), loadReceiptPostings: async () => mocks.jobs, postingCommand: mocks.command }));
vi.mock('@/lib/approvalSapPosting', async original => ({ ...await original<typeof import('@/lib/approvalSapPosting')>(), approvalSapApis: () => ({ api, reader: { rowKey: 'GateId' } }), approvalSapBody: () => ({ PostingDate: '2026-12-15' }) }));
vi.mock('@/lib/sapPostingTransport', () => ({ executeSapPosting: mocks.execute }));
vi.mock('@/lib/sapConfiguredRead', () => ({ readSapScoped: mocks.read }));
vi.mock('@/lib/sapApiSchemas', () => ({ buildSchemaFromApi: () => ({ childKey: 'Lines' }) }));
vi.mock('@/lib/grnGateData', () => ({ grnGateReadPath: () => '/sap/service/0001/Headers', findGrnGate: (rows: unknown[]) => rows[0] }));
vi.mock('@/lib/receiptHistory', () => ({ recordReceiptEvent: vi.fn() }));
vi.mock('@/lib/receiptUpdates', () => ({ useReceiptUpdates: () => {}, notifyReceiptUpdate: vi.fn() }));
vi.mock('@/lib/approvalGrnReceipt', () => ({ approvalGrnReceipt: () => null }));
vi.mock('@/components/SapPostingHistory', () => ({ SapPostingHistory: () => null }));
vi.mock('@/components/PostedGrnCancelButton', () => ({ PostedGrnCancelButton: () => null }));
const approval = { gate_id: '2007260151', plant_id: 'p', receipt_type: 'DMR', status: 'Approved', round: 1, role_ids: ['r'] } as Approval;
const prepared = { id: 'job', gate_id: approval.gate_id, kind: 'GRN', mode: 'Automatic', state: 'Prepared', updated_at: 'prepared', approval_round: 1, api_name: api.name, endpoint: api.endpoint, request_body: { PostingDate: '2026-12-15' }, documents: [] };
beforeEach(() => {
  vi.clearAllMocks(); mocks.jobs = []; mocks.configs = [{ posting_kind: 'GRN', posting_mode: 'Manual' }]; mocks.live = { row: { GateId: approval.gate_id, GateStatus: 'OPEN' }, childKey: 'Lines', loading: false, error: '', actorAllowed: true }; mocks.can.mockReturnValue(true);
  mocks.read.mockResolvedValue([mocks.live.row]);
  mocks.command.mockImplementation(async () => { mocks.jobs = [prepared]; return prepared; });
  mocks.execute.mockImplementation(async () => { mocks.jobs = [{ ...prepared, state: 'Posted', updated_at: 'posted', documents: [{ material_doc: '5000000151' }] }]; return { ok: true, documents: [{ material_doc: '5000000151' }] }; });
});
afterEach(cleanup);

it('Manual approval then Automatic settings enables explicit posting with exactly one attempt and no second approval', async () => {
  render(<ReceiptPostingPanel gateId={approval.gate_id} approval={approval} />);
  await waitFor(() => expect(screen.getByRole('button', { name: 'Refresh' })).toBeEnabled());
  expect(mocks.execute).not.toHaveBeenCalled();
  mocks.configs = [{ posting_kind: 'GRN', posting_mode: 'Automatic' }];
  fireEvent.click(screen.getByRole('button', { name: 'Refresh' }));
  const button = await screen.findByRole('button', { name: 'Auto post' });
  await waitFor(() => expect(button).toBeEnabled());
  expect(mocks.execute).not.toHaveBeenCalled();
  fireEvent.click(button); fireEvent.click(button);
  await waitFor(() => expect(mocks.execute).toHaveBeenCalledTimes(1));
  expect(mocks.command.mock.calls.map(call => call[2])).toEqual(['prepare']);
  expect(mocks.command.mock.calls[0][0]).toBe('2007260151');
  expect(mocks.execute.mock.calls[0][4]).toBe(true);
  await waitFor(() => expect(screen.getByRole('button', { name: 'Refresh' })).toBeEnabled());
  fireEvent.click(screen.getByRole('button', { name: 'Refresh' }));
  expect(mocks.execute).toHaveBeenCalledTimes(1);
});

it.each(['Manual', 'Automatic'])('a SAP-posted receipt with no app job cannot post again in %s mode', async mode => {
  mocks.configs = [{ posting_kind: 'GRN', posting_mode: mode }]; mocks.live.row = { GateId: approval.gate_id, GateStatus: 'GR POSTED', MaterialDoc: '5000000151' };
  render(<ReceiptPostingPanel gateId={approval.gate_id} approval={approval} autoStart />);
  await screen.findByText('5000000151');
  expect(screen.queryByRole('button', { name: 'Auto post' })).toBeNull();
  expect(mocks.command).not.toHaveBeenCalled(); expect(mocks.execute).not.toHaveBeenCalled();
});

it.each(['loading', 'error', 'uncertain', 'permission'])('disables Auto post for %s rather than silently doing nothing', async reason => {
  mocks.configs = [{ posting_kind: 'GRN', posting_mode: 'Automatic' }];
  if (reason === 'loading') mocks.live.loading = true;
  if (reason === 'error') mocks.live.error = 'SAP unavailable';
  if (reason === 'uncertain') mocks.jobs = [{ ...prepared, state: 'Uncertain' }];
  if (reason === 'permission') { mocks.can.mockReturnValue(false); mocks.live.actorAllowed = false; }
  render(<ReceiptPostingPanel gateId={approval.gate_id} approval={approval} autoStart />);
  expect(await screen.findByRole('button', { name: 'Auto post' })).toBeDisabled();
  expect(mocks.command).not.toHaveBeenCalled(); expect(mocks.execute).not.toHaveBeenCalled();
});

it('read-only submitter status never starts posting or exposes a write control', async () => {
  mocks.configs = [{ posting_kind: 'GRN', posting_mode: 'Automatic' }]; mocks.jobs = [prepared];
  render(<ReceiptPostingPanel gateId={approval.gate_id} approval={approval} readOnly autoStart />);
  await waitFor(() => expect(screen.getByRole('button', { name: 'Refresh' })).toBeEnabled());
  expect(screen.queryByRole('button', { name: 'Auto post' })).toBeNull();
  expect(screen.queryByRole('button', { name: 'Post prepared GRN' })).toBeNull();
  expect(mocks.command).not.toHaveBeenCalled(); expect(mocks.execute).not.toHaveBeenCalled();
});

it('keeps a slow posting busy and prevents a second dispatch', async () => {
  mocks.configs = [{ posting_kind: 'GRN', posting_mode: 'Automatic' }]; mocks.jobs = [prepared];
  let finish: ((value: unknown) => void) | undefined;
  mocks.execute.mockImplementation(() => new Promise(resolve => { finish = resolve; }));
  render(<ReceiptPostingPanel gateId={approval.gate_id} approval={approval} />);
  const button = await screen.findByRole('button', { name: 'Auto post' });
  fireEvent.click(button);
  await waitFor(() => expect(mocks.execute).toHaveBeenCalledTimes(1));
  expect(button).toBeDisabled(); expect(button).toHaveAttribute('aria-busy', 'true');
  fireEvent.click(button); expect(mocks.execute).toHaveBeenCalledTimes(1);
  await act(async () => { finish?.({ ok: false, error: 'Connection lost' }); });
  await waitFor(() => expect(screen.getByRole('button', { name: 'Refresh' })).toBeEnabled());
});
const stale = { ...prepared, state: 'Uncertain', updated_at: '2020-01-01T00:00:00Z', review_note: 'SAP outcome requires verification; automatic retry blocked.' };
it('an unconfirmed attempt that SAP shows as not posted posts once after one confirmation, without admin verification or re-approval', async () => {
  mocks.configs = [{ posting_kind: 'GRN', posting_mode: 'Automatic' }]; mocks.jobs = [stale];
  mocks.command.mockImplementation(async (_gate: string, _kind: string, action: string) => { mocks.jobs = [action === 'release' ? { ...stale, state: 'NeedsPreparation', review_note: 'Released' } : prepared]; return mocks.jobs[0]; });
  render(<ReceiptPostingPanel gateId={approval.gate_id} approval={approval} />);
  const button = await screen.findByRole('button', { name: 'Auto post' });
  await waitFor(() => expect(button).toBeEnabled());
  expect(screen.getByText('SAP shows not posted — you can post.')).toBeInTheDocument();
  fireEvent.click(button);
  expect(mocks.command).not.toHaveBeenCalled(); expect(mocks.execute).not.toHaveBeenCalled();
  fireEvent.click(await screen.findByRole('button', { name: 'Yes, post now' }));
  await waitFor(() => expect(mocks.execute).toHaveBeenCalledTimes(1));
  expect(mocks.command.mock.calls.map(call => call[2])).toEqual(['release', 'prepare']);
  await waitFor(() => expect(screen.getByRole('button', { name: 'Refresh' })).toBeEnabled());
  expect(mocks.execute).toHaveBeenCalledTimes(1);
});
it('declining the confirmation sends nothing', async () => {
  mocks.configs = [{ posting_kind: 'GRN', posting_mode: 'Automatic' }]; mocks.jobs = [stale];
  render(<ReceiptPostingPanel gateId={approval.gate_id} approval={approval} />);
  const button = await screen.findByRole('button', { name: 'Auto post' });
  await waitFor(() => expect(button).toBeEnabled());
  fireEvent.click(button); fireEvent.click(await screen.findByRole('button', { name: 'No' }));
  expect(screen.queryByRole('button', { name: 'Yes, post now' })).toBeNull();
  expect(mocks.command).not.toHaveBeenCalled(); expect(mocks.execute).not.toHaveBeenCalled();
});
it.each(['recent', 'posted', 'unreadable', 'permission', 'readOnly'])('keeps an unconfirmed attempt locked when %s', async reason => {
  mocks.configs = [{ posting_kind: 'GRN', posting_mode: 'Automatic' }]; mocks.jobs = [reason === 'recent' ? { ...stale, updated_at: new Date().toISOString() } : stale];
  if (reason === 'posted') mocks.live.row = { GateId: approval.gate_id, GateStatus: 'GR POSTED', MaterialDoc: '5000000151' };
  if (reason === 'unreadable') mocks.live = { ...mocks.live, row: null, error: 'SAP unavailable' };
  if (reason === 'permission') { mocks.can.mockReturnValue(false); mocks.live.actorAllowed = false; }
  render(<ReceiptPostingPanel gateId={approval.gate_id} approval={approval} readOnly={reason === 'readOnly'} />);
  await waitFor(() => expect(screen.getByRole('button', { name: 'Refresh' })).toBeEnabled());
  const button = screen.queryByRole('button', { name: 'Auto post' });
  if (button) expect(button).toBeDisabled();
  expect(screen.queryByText('SAP shows not posted — you can post.')).toBeNull();
  if (reason === 'readOnly') expect(screen.getByText('Open Approvals to post this receipt.')).toBeInTheDocument();
  expect(mocks.command).not.toHaveBeenCalled(); expect(mocks.execute).not.toHaveBeenCalled();
});
it('a clear SAP rejection shows Failed — not posted and leaves Auto post available', async () => {
  mocks.configs = [{ posting_kind: 'GRN', posting_mode: 'Automatic' }];
  mocks.jobs = [{ ...prepared, state: 'NeedsPreparation', review_note: 'SAP rejected the request; nothing was posted.\nMessage: Posting period is not open' }];
  render(<ReceiptPostingPanel gateId={approval.gate_id} approval={approval} />);
  expect(await screen.findByText('GRN · Failed — not posted')).toBeInTheDocument();
  await waitFor(() => expect(screen.getByRole('button', { name: 'Auto post' })).toBeEnabled());
  expect(screen.getByText(/Posting period is not open/)).toBeInTheDocument();
  expect(mocks.execute).not.toHaveBeenCalled();
});
