import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { MemoryRouter } from 'react-router-dom';
import { TooltipProvider } from '@/components/ui/tooltip';
import Approvals from '@/pages/Approvals';
import { setUserScope } from '@/lib/userScope';

const { load } = vi.hoisted(() => ({ load: vi.fn() }));
const plant = { id: 'p1', code: '2007', name: 'Plant 2007', status: 'active', deleted_at: null };
vi.mock('@/lib/auth', () => ({ useAuth: () => ({ user: { id: 'u' }, can: () => true }) }));
vi.mock('@/lib/receiptApprovals', () => ({ loadApprovals: load, receiptActorAllowed: async () => true }));
vi.mock('@/lib/rbac', () => ({ fetchPlants: async () => [plant], fetchRoles: async () => [{ id: 'r1', name: 'Approver' }] }));
vi.mock('@/lib/receiptApprovers', () => ({ loadReceiptApprovers: async () => [], approverIdentityLabel: () => '' }));
vi.mock('@/lib/receiptUpdates', () => ({ useReceiptUpdates: () => undefined }));
vi.mock('@/hooks/useDmrPlants', () => ({ useDmrPlants: () => ({ loading: false, sourceError: '', refresh: vi.fn(), data: { codes: ['2007', '9999'], plants: [plant] } }) }));
vi.mock('@/components/DmrPlantSourceStatus', () => ({ DmrPlantSourceStatus: () => null }));
vi.mock('@/components/ReceiptApprovalPanel', () => ({ ReceiptApprovalPanel: () => null }));
vi.mock('@/components/ApproverMatrixDialog', () => ({ ApproverMatrixDialog: () => null }));
vi.mock('@/components/ApprovalCommentsDialog', () => ({ ApprovalCommentsDialog: () => null }));
vi.mock('@/components/DmrAttachmentsDialog', () => ({ DmrAttachmentsDialog: ({ gateId, onClose }: { gateId: string; onClose: () => void }) => <div role="dialog" aria-label="Invoice attachments">{gateId}<button onClick={onClose}>Close attachments</button></div> }));
vi.mock('@/components/ApprovalReceiptViewDialog', () => ({ ApprovalReceiptViewDialog: ({ gateId, onClose }: { gateId: string; onClose: () => void }) => <div role="dialog" aria-label="Receipt view">{gateId}<button onClick={onClose}>Close view</button></div> }));

beforeEach(() => {
  setUserScope({ userId: 'u', ready: true, plant, role: { id: 'r1', name: 'Approver', is_master: false } });
  load.mockResolvedValue([
    { id: 'a1', gate_id: '2007260141', plant_id: 'p1', receipt_type: 'DMR', status: 'Pending', current_level: 1, role_ids: ['r1'], round: 1, submitted_by: 'u' },
    { id: 'a2', gate_id: '9999000001', plant_id: 'p2', receipt_type: 'DMR', status: 'Pending', current_level: 1, role_ids: ['r1'], round: 1, submitted_by: 'u' },
  ]);
});
afterEach(() => { cleanup(); setUserScope(null); vi.clearAllMocks(); });

it('loads assigned receipts with unregistered SAP plants and keeps search and refresh usable', async () => {
  render(<MemoryRouter><TooltipProvider><Approvals /></TooltipProvider></MemoryRouter>);
  await screen.findByText('2007260141');
  expect(screen.queryByText('9999000001')).not.toBeInTheDocument();
  fireEvent.change(screen.getByLabelText('Search approval receipts'), { target: { value: '2007260141' } });
  expect(screen.getByText('2007260141')).toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: 'Refresh' }));
  await waitFor(() => expect(load).toHaveBeenCalledTimes(2));
  await screen.findByText('2007260141');
});

it('shows a rejected read rather than crashing on unregistered plant options', async () => {
  load.mockRejectedValue({ message: 'Unauthorized' });
  render(<MemoryRouter><TooltipProvider><Approvals /></TooltipProvider></MemoryRouter>);
  expect(await screen.findByRole('alert')).toHaveTextContent('Unauthorized');
});

it('opens the selected receipt and preserves inbox search on closing without reloading approvals', async () => {
  render(<MemoryRouter><TooltipProvider><Approvals /></TooltipProvider></MemoryRouter>);
  await screen.findByText('2007260141');
  fireEvent.change(screen.getByLabelText('Search approval receipts'), { target: { value: '2007260141' } });
  fireEvent.click(screen.getByRole('button', { name: 'View receipt 2007260141' }));
  expect(screen.getByRole('dialog')).toHaveTextContent('2007260141');
  fireEvent.click(screen.getByRole('button', { name: 'Close view' }));
  expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  expect(screen.getByLabelText('Search approval receipts')).toHaveValue('2007260141');
  expect(load).toHaveBeenCalledTimes(1);
});

it.each(['DMR', 'DSR', 'DER'])('opens attachments for the exact %s receipt and preserves inbox state', async receiptType => {
  load.mockResolvedValue([{ id: 'a1', gate_id: '2007260141', plant_id: 'p1', receipt_type: receiptType, status: 'Pending', current_level: 1, role_ids: ['r1'], round: 1, submitted_by: 'u' }]);
  render(<MemoryRouter><TooltipProvider><Approvals /></TooltipProvider></MemoryRouter>);
  await screen.findByText('2007260141');
  fireEvent.change(screen.getByLabelText('Search approval receipts'), { target: { value: '2007260141' } });
  fireEvent.click(screen.getByRole('button', { name: 'Invoice attachments for 2007260141' }));
  expect(screen.getByRole('dialog', { name: 'Invoice attachments' })).toHaveTextContent('2007260141');
  fireEvent.click(screen.getByRole('button', { name: 'Close attachments' }));
  expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  expect(screen.getByLabelText('Search approval receipts')).toHaveValue('2007260141');
  expect(load).toHaveBeenCalledTimes(1);
});
