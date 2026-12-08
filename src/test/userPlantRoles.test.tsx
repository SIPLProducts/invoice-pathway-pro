import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { UsersTab } from '@/pages/admin/UsersTab';
import type { PlantRow, RoleRow, UserRow } from '@/lib/rbac';

const { save } = vi.hoisted(() => ({ save: vi.fn() }));
vi.mock('@/lib/auth', () => ({ useAuth: () => ({ can: () => true }) }));
vi.mock('@/lib/rbac', () => ({ callAdmin: save }));
vi.mock('@/hooks/useDmrPlants', () => ({ useDmrPlants: () => ({ loading: false, sourceError: null, data: { codes: ['2007', '2008'], plants: [] } }) }));
vi.mock('@/components/DmrPlantSourceStatus', () => ({ DmrPlantSourceStatus: () => null }));

const plants = ['2007', '2008'].map(code => ({ id: code, code, name: code, status: 'active', deleted_at: null })) as PlantRow[];
const roles = ['Create DMR', 'Approver'].map(name => ({ id: name, name, status: 'active' })) as RoleRow[];
const user = { id: 'test', sap_user_id: 'test', name: 'Test User', email: 'test@example.com', contact: '9812345678', status: 'active', plants: [{ plant_id: '2007' }, { plant_id: '2008' }], roles: [{ plant_id: '2007', role_id: 'Approver' }, { plant_id: '2008', role_id: 'Create DMR' }] } as UserRow;
beforeEach(() => { save.mockResolvedValue({ ok: true }); HTMLElement.prototype.scrollIntoView = vi.fn(); });
afterEach(() => { cleanup(); vi.clearAllMocks(); });

it('saves both selected roles for plant 2007 without changing plant 2008 and reads them back on edit', async () => {
  const props = { users: [user], plants, roles, loading: false, reload: vi.fn() };
  const view = render(<UsersTab {...props} />);
  fireEvent.click(screen.getByRole('button', { name: 'Edit user' }));
  fireEvent.click(screen.getByRole('button', { name: 'Roles for plant 2007' }));
  fireEvent.click(screen.getByRole('checkbox', { name: 'Create DMR for plant 2007' }));
  expect(screen.getByRole('checkbox', { name: 'Approver for plant 2007' })).toBeChecked();
  fireEvent.keyDown(screen.getByRole('checkbox', { name: 'Approver for plant 2007' }), { key: 'Escape' });
  fireEvent.click(screen.getByRole('button', { name: 'Save' }));
  await waitFor(() => expect(save).toHaveBeenCalled());
  const pairs = save.mock.calls[0][1].roles;
  expect(pairs).toEqual([{ plant_id: '2007', role_id: 'Approver' }, { plant_id: '2007', role_id: 'Create DMR' }, { plant_id: '2008', role_id: 'Create DMR' }]);
  await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
  view.rerender(<UsersTab {...props} users={[{ ...user, roles: pairs }]} />);
  fireEvent.click(screen.getByRole('button', { name: 'Edit user' }));
  fireEvent.click(screen.getByRole('button', { name: 'Roles for plant 2007' }));
  expect(screen.getByRole('checkbox', { name: 'Create DMR for plant 2007' })).toBeChecked();
  expect(screen.getByRole('checkbox', { name: 'Approver for plant 2007' })).toBeChecked();
});