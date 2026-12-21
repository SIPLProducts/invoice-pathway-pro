import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { ApprovalHierarchyTab } from '@/pages/admin/ApprovalHierarchyTab';
import type { PlantRow, RoleRow } from '@/lib/rbac';
const { people, rpc, source } = vi.hoisted(() => ({ people: vi.fn(), rpc: vi.fn(), source: { loading: false, sourceError: '', data: { codes: ['2007'], plants: [] } } }));
vi.mock('@/lib/auth', () => ({ useAuth: () => ({ can: () => true }) }));
vi.mock('@/hooks/useDmrPlants', () => ({ useDmrPlants: () => source }));
vi.mock('@/components/DmrPlantSourceStatus', () => ({ DmrPlantSourceStatus: () => null }));
vi.mock('@/lib/approvalPeople', () => ({ loadPlantApprovalPeople: people }));
vi.mock('@/lib/approvalPostingConfig', async original => ({ ...await original<typeof import('@/lib/approvalPostingConfig')>(), loadApprovalPostingConfigs: async () => [] }));
vi.mock('@/integrations/supabase/client', () => ({ supabase: { rpc, from: () => ({ select: () => ({ then: (callback: any) => Promise.resolve(callback({ data: [], error: null })), eq: () => ({ eq: () => ({ maybeSingle: async () => ({ data: null, error: null }) }) }) }) }) } }));
const registered = [{ id: 'one', code: '2007', name: '2007', status: 'active', deleted_at: null }, { id: 'new', code: '0056', name: '0056', status: 'active', deleted_at: null }] as PlantRow[];
const roles = [{ id: 'role', name: 'Approver', status: 'active', deleted_at: null }] as RoleRow[];
beforeEach(() => { vi.clearAllMocks(); source.loading = false; source.sourceError = ''; people.mockResolvedValue([{ role_id: 'role', people: [{ user_id: 'person', name: 'Test Approver', sap_user_id: '0056' }] }]); rpc.mockResolvedValue({ error: null }); HTMLElement.prototype.scrollIntoView = vi.fn(); });
beforeEach(() => { vi.stubGlobal('ResizeObserver', class { observe() {} unobserve() {} disconnect() {} }); });
afterEach(() => { cleanup(); vi.unstubAllGlobals(); });
it.each(['', 'SAP unavailable'])('offers new registered plant and saves its eligible chain with source error %s', async error => {
  source.sourceError = error;
  render(<ApprovalHierarchyTab plants={registered} roles={roles} />);
  fireEvent.click(screen.getByRole('combobox', { name: 'Hierarchy plant' }));
  fireEvent.click(await screen.findByRole('option', { name: /^0056$/ }));
  await waitFor(() => expect(people).toHaveBeenCalledWith('new'));
  await waitFor(() => expect(screen.getByRole('button', { name: /Add level/ })).toBeEnabled());
  expect(rpc).not.toHaveBeenCalled();
  fireEvent.click(screen.getByRole('button', { name: /Add level/ }));
  fireEvent.click(screen.getByRole('combobox', { name: 'Level 1 approver user' }));
  fireEvent.click(await screen.findByRole('option', { name: /^0056 · Test Approver · Approver$/ }));
  fireEvent.click(screen.getByRole('button', { name: /^Save hierarchy$/ }));
  await waitFor(() => expect(rpc).toHaveBeenCalledWith('save_approval_hierarchy', { _plant: 'new', _type: 'DMR', _roles: ['role'], _users: ['person'] }));
});
it('does not block active registered choices while the independent SAP check loads', () => {
  source.loading = true;
  render(<ApprovalHierarchyTab plants={registered} roles={roles} />);
  expect(screen.getByRole('combobox', { name: 'Hierarchy plant' })).toBeEnabled();
});
it('blocks configuration if registered plants cannot be confirmed', () => {
  render(<ApprovalHierarchyTab plants={registered} roles={roles} plantsError="Access denied" />);
  expect(screen.getByRole('combobox', { name: 'Hierarchy plant' })).toBeDisabled();
  expect(screen.getByRole('button', { name: /^Save hierarchy$/ })).toBeDisabled();
  expect(rpc).not.toHaveBeenCalled();
});
it('does not allow configuration without an eligible assigned approver', async () => {
  people.mockResolvedValue([]);
  render(<ApprovalHierarchyTab plants={registered} roles={roles} />);
  fireEvent.click(screen.getByRole('combobox', { name: 'Hierarchy plant' }));
  fireEvent.click(await screen.findByRole('option', { name: /^0056$/ }));
  await waitFor(() => expect(screen.getByRole('button', { name: /Add level/ })).toBeEnabled());
  fireEvent.click(screen.getByRole('button', { name: /Add level/ }));
  expect(screen.getByRole('button', { name: /^Save hierarchy$/ })).toBeDisabled();
  expect(rpc).not.toHaveBeenCalled();
});
it.each(['2019', '2020', '2022'])('finds and selects late registered plant %s without SAP receipts or writes', async code => {
  const plants = [...registered, ...['2019', '2020', '2022'].map(code => ({ ...registered[0], id: `id-${code}`, code, name: code }))];
  render(<ApprovalHierarchyTab plants={plants} roles={roles} />);
  fireEvent.click(screen.getByRole('combobox', { name: 'Hierarchy plant' }));
  fireEvent.change(screen.getByRole('combobox', { name: 'Search hierarchy plants' }), { target: { value: code } });
  await waitFor(() => expect(screen.getAllByRole('option')).toHaveLength(1));
  fireEvent.click(await screen.findByRole('option', { name: new RegExp(`^${code}$`) }));
  await waitFor(() => expect(people).toHaveBeenCalledWith(`id-${code}`));
  expect(screen.getByRole('combobox', { name: 'Hierarchy plant' })).toHaveTextContent(code);
  expect(rpc).not.toHaveBeenCalled();
});
it('does not make inactive historical or unregistered plants newly selectable', async () => {
  source.data.codes = ['2007', '9999', '2008'];
  try {
    render(<ApprovalHierarchyTab plants={[...registered, { ...registered[0], id: 'inactive', code: '2008', name: '2008', status: 'inactive' }]} roles={roles} />);
    fireEvent.click(screen.getByRole('combobox', { name: 'Hierarchy plant' }));
    expect(await screen.findByRole('option', { name: /^2008 — Inactive$/ })).toHaveAttribute('aria-disabled', 'true');
    expect(screen.getByRole('option', { name: /^9999 — Not registered$/ })).toHaveAttribute('aria-disabled', 'true');
    expect(rpc).not.toHaveBeenCalled();
  } finally { source.data.codes = ['2007']; }
});