import { fireEvent, render, screen, cleanup } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { ReceiptApprovalPanel } from '@/components/ReceiptApprovalPanel';

const mocks = vi.hoisted(() => ({ hierarchy: null as unknown, hierarchyError: null as unknown, type: 'DMR', approval: null as unknown, jobs: [] as unknown[], load: vi.fn(), action: vi.fn() }));
vi.mock('@/lib/auth', () => ({ useAuth: () => ({ can: () => true, user: { id: 'user' } }) }));
vi.mock('@/lib/rbac', () => ({ fetchPlants: async () => [{ id: 'p2008', code: '2008' }], fetchRoles: async () => [] }));
vi.mock('@/hooks/useDmrPlants', () => ({ useDmrPlants: () => ({ loading: false, sourceError: '', refresh: vi.fn(), data: { rows: [{ GateId: '2008260142', Plant: '2008', GateStatus: '' }], rowKey: 'GateId', path: 'Plant', plants: [{ id: 'p2008', code: '2008', status: 'active' }] } }) }));
vi.mock('@/lib/receiptApprovals', async original => ({ ...await original<typeof import('@/lib/receiptApprovals')>(), receiptActorAllowed: async () => false, approvalAction: mocks.action }));
vi.mock('@/lib/receiptUpdates', () => ({ notifyReceiptUpdate: vi.fn(), useReceiptUpdates: vi.fn() }));
vi.mock('@/lib/receiptApprovers', () => ({ loadReceiptApprovers: async () => [], approverIdentityLabel: () => '', approvalLevelStatus: () => '' }));
vi.mock('@/components/ReceiptPostingPanel', () => ({ ReceiptPostingPanel: () => null }));
vi.mock('@/lib/receiptPosting', () => ({ loadReceiptPostings: mocks.load }));
vi.mock('@/integrations/supabase/client', () => ({ supabase: { from: (table: string) => {
  const chain = { select: () => chain, eq: () => chain, maybeSingle: async () => ({ data: table === 'approval_hierarchies' ? mocks.hierarchy : table === 'receipt_records' ? { receipt_type: mocks.type } : table === 'receipt_approvals' ? mocks.approval : null, error: table === 'approval_hierarchies' ? mocks.hierarchyError : null }) };
  return chain;
} } }));
beforeEach(() => { mocks.hierarchy = null; mocks.hierarchyError = null; mocks.type = 'DMR'; mocks.approval = null; mocks.jobs = []; mocks.load.mockReset().mockResolvedValue([]); mocks.action.mockClear(); });
afterEach(cleanup);
function open() { render(<MemoryRouter><ReceiptApprovalPanel gateId="2008260142" mode="submission" onClose={vi.fn()}/></MemoryRouter>); }
it.each([['DMR', 'Open Create GRN'], ['DSR', 'Open Service Entry']])('offers the %s manual route only for confirmed missing hierarchy', async (type, label) => {
  mocks.type = type; open(); await screen.findByRole('link', { name: label });
  const submit = screen.getByRole('button', { name: 'Submit for approval' }); expect(submit).toBeDisabled();
  fireEvent.click(submit); expect(mocks.action).not.toHaveBeenCalled();
  expect(mocks.load).toHaveBeenCalledExactlyOnceWith('2008260142');
});
it('does not treat a failed hierarchy lookup as missing or grant manual navigation', async () => {
  mocks.hierarchyError = { message: 'Access denied' }; open();
  await screen.findByText('Approval hierarchy unavailable'); expect(screen.queryByRole('link')).toBeNull();
  expect(mocks.load).not.toHaveBeenCalled(); expect(screen.getByRole('button', { name: 'Submit for approval' })).toBeDisabled();
});
it('does not treat incomplete assignments as no hierarchy', async () => {
  mocks.hierarchy = { id: 'h', role_ids: ['r'], approver_user_ids: [] }; open();
  await screen.findByText('Approval hierarchy unavailable'); expect(screen.queryByRole('link')).toBeNull();
  expect(mocks.load).not.toHaveBeenCalled();
});
it('does not treat an unknown receipt type as no hierarchy', async () => {
  mocks.type = ''; open(); await screen.findByText('Receipt type needs updating.');
  expect(screen.queryByRole('link')).toBeNull(); expect(mocks.load).not.toHaveBeenCalled();
});