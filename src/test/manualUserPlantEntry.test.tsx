import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
const mocks = vi.hoisted(() => ({ register: vi.fn(), save: vi.fn(), canCreate: true }));
vi.mock('@/lib/auth', () => ({ useAuth: () => ({ can: (_screen: string, action: string) => action === 'create' ? mocks.canCreate : true }) }));
vi.mock('@/lib/rbac', () => ({ callAdmin: mocks.save }));
vi.mock('@/hooks/useDmrPlants', () => ({ useDmrPlants: () => ({ loading: false, sourceError: 'SAP unavailable', refresh: vi.fn() }) }));
vi.mock('@/components/DmrPlantSourceStatus', () => ({ DmrPlantSourceStatus: () => null }));
vi.mock('@/lib/manualUserPlant', async original => ({ ...await original<typeof import('@/lib/manualUserPlant')>(), registerManualUserPlant: mocks.register }));
import { UsersTab } from '@/pages/admin/UsersTab';
import type { PlantRow, RoleRow, UserRow } from '@/lib/rbac';
const plant = { id: 'p1', code: '2007', name: '2007', status: 'active', deleted_at: null } as PlantRow;
const added = { ...plant, id: 'p2', code: '0056', name: '0056' };
const role = { id: 'role', name: 'Approver', status: 'active' } as RoleRow;
const user = { id: 'test', name: 'Test User', sap_user_id: 'test', email: 'test@example.com', contact: '9812345678', status: 'active', plants: [{ plant_id: 'p1' }], roles: [{ plant_id: 'p1', role_id: 'role' }] } as UserRow;
beforeEach(() => { vi.clearAllMocks(); mocks.canCreate = true; mocks.register.mockResolvedValue(added); mocks.save.mockResolvedValue({}); HTMLElement.prototype.scrollIntoView = vi.fn(); });
afterEach(cleanup);
function open() { render(<UsersTab users={[user]} plants={[plant]} roles={[role]} loading={false} reload={vi.fn()} />); fireEvent.click(screen.getByRole('button', { name: 'Edit user' })); }
function add(code: string) { fireEvent.change(screen.getByRole('textbox', { name: 'Manual plant code' }), { target: { value: code } }); fireEvent.click(screen.getByRole('button', { name: 'Add plant' })); }
it('selects existing active plant without registration during SAP errors', () => { open(); add(' 2007 '); expect(mocks.register).not.toHaveBeenCalled(); expect(screen.getByRole('button', { name: 'User plants' })).toBeEnabled(); expect(screen.getByRole('button', { name: 'Roles for plant 2007' })).toBeInTheDocument(); });
it('adds new plant, requires its role and saves exact IDs while preserving previous roles', async () => {
  open(); add(' 0056 ');
  await screen.findByRole('button', { name: 'Roles for plant 0056' });
  fireEvent.click(screen.getByRole('button', { name: 'Save' })); expect(mocks.save).not.toHaveBeenCalled();
  fireEvent.click(screen.getByRole('button', { name: 'Roles for plant 0056' }));
  fireEvent.click(screen.getByRole('checkbox', { name: 'Approver — Roles for plant 0056' }));
  fireEvent.keyDown(screen.getByRole('checkbox', { name: 'Approver — Roles for plant 0056' }), { key: 'Escape' });
  fireEvent.click(screen.getByRole('button', { name: 'Save' }));
  await waitFor(() => expect(mocks.save).toHaveBeenCalledWith('update_user', expect.objectContaining({ plant_ids: ['p1', 'p2'], roles: [{ plant_id: 'p1', role_id: 'role' }, { plant_id: 'p2', role_id: 'role' }] })));
});
it('blocks new registration without create permission but permits existing selection', () => { mocks.canCreate = false; open(); add('0056'); expect(screen.getByRole('alert')).toHaveTextContent('permission'); expect(mocks.register).not.toHaveBeenCalled(); add('2007'); expect(screen.queryByRole('alert')).not.toBeInTheDocument(); });
it('failed registration adds no assignment and releases Save', async () => { mocks.register.mockRejectedValue(new Error('permission denied')); open(); add('0056'); await screen.findByText('permission denied'); expect(screen.queryByRole('button', { name: 'Roles for plant 0056' })).not.toBeInTheDocument(); expect(screen.getByRole('button', { name: 'Save' })).toBeEnabled(); });
it('prevents duplicate registration and user save while plant request runs', async () => { let finish: ((p: PlantRow) => void) | undefined; mocks.register.mockImplementation(() => new Promise(resolve => { finish = resolve; })); open(); add('0056'); expect(screen.getByRole('button', { name: 'Save' })).toBeDisabled(); fireEvent.click(screen.getByRole('button', { name: 'Add plant' })); expect(mocks.register).toHaveBeenCalledOnce(); finish?.(added); await waitFor(() => expect(screen.getByRole('button', { name: 'Save' })).toBeEnabled()); });
