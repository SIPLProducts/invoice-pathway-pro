import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { UsersTab } from '@/pages/admin/UsersTab';
import type { PlantRow, RoleRow, UserRow } from '@/lib/rbac';

const { save } = vi.hoisted(() => ({ save: vi.fn() }));
vi.mock('@/lib/auth', () => ({ useAuth: () => ({ can: () => true }) }));
vi.mock('@/lib/rbac', () => ({ callAdmin: save }));
vi.mock('@/hooks/useDmrPlants', () => ({ useDmrPlants: () => ({ loading: false, sourceError: null, data: { codes: ['2007', '2008'], plants } }) }));
vi.mock('@/components/DmrPlantSourceStatus', () => ({ DmrPlantSourceStatus: () => null }));

const plants = ['2007', '2008'].map(code => ({ id: code, code, name: code, status: 'active', deleted_at: null })) as PlantRow[];
const roles = ['Create DMR', 'Approver'].map(name => ({ id: name, name, status: 'active' })) as RoleRow[];
const user = { id: 'test', sap_user_id: 'test', name: 'Test User', email: 'test@example.com', contact: '9812345678', status: 'active', plants: [{ plant_id: '2007' }, { plant_id: '2008' }], roles: [{ plant_id: '2007', role_id: 'Approver' }, { plant_id: '2008', role_id: 'Create DMR' }] } as UserRow;
beforeEach(() => { save.mockResolvedValue({ ok: true }); HTMLElement.prototype.scrollIntoView = vi.fn(); });
afterEach(() => { cleanup(); vi.clearAllMocks(); });

it('filters users by multiple roles and plants combined with status', () => {
  const users = [
    { ...user, id: 'one', name: 'Person One', plants: [{ plant_id: '2007' }], roles: [{ plant_id: '2007', role_id: 'Approver' }] },
    { ...user, id: 'two', name: 'Person Two', plants: [{ plant_id: '2008' }], roles: [{ plant_id: '2008', role_id: 'Create DMR' }] },
    { ...user, id: 'three', name: 'Person Three', status: 'inactive', plants: [{ plant_id: '2008' }], roles: [{ plant_id: '2008', role_id: 'Create DMR' }] },
  ];
  render(<UsersTab users={users} plants={plants} roles={roles} loading={false} reload={vi.fn()} />);
  fireEvent.click(screen.getByRole('button', { name: 'User role filter' }));
  fireEvent.click(screen.getByRole('checkbox', { name: 'Approver' }));
  expect(screen.queryByText('Person Two')).not.toBeInTheDocument();
  fireEvent.click(screen.getByRole('checkbox', { name: 'Create DMR' }));
  expect(screen.getByText('Person Two')).toBeInTheDocument();
  fireEvent.keyDown(screen.getByRole('checkbox', { name: 'Create DMR' }), { key: 'Escape' });
  fireEvent.click(screen.getByRole('button', { name: 'User plant filter' }));
  fireEvent.click(screen.getByRole('checkbox', { name: '2008' }));
  expect(screen.queryByText('Person One')).not.toBeInTheDocument();
  fireEvent.click(screen.getByRole('checkbox', { name: '2007' }));
  expect(screen.getByText('Person One')).toBeInTheDocument();
  fireEvent.keyDown(screen.getByRole('checkbox', { name: '2007' }), { key: 'Escape' });
  fireEvent.click(screen.getByRole('button', { name: 'User status filter' }));
  fireEvent.click(screen.getByRole('checkbox', { name: 'Active' }));
  expect(screen.queryByText('Person Three')).not.toBeInTheDocument();
  fireEvent.click(screen.getByRole('checkbox', { name: 'Inactive' }));
  expect(screen.getByText('Person Three')).toBeInTheDocument();
  expect(save).not.toHaveBeenCalled();
});

it('saves both selected roles for plant 2007 without changing plant 2008 and reads them back on edit', async () => {
  const props = { users: [user], plants, roles, loading: false, reload: vi.fn() };
  const view = render(<UsersTab {...props} />);
  fireEvent.click(screen.getByRole('button', { name: 'Edit user' }));
  fireEvent.click(screen.getByRole('button', { name: 'Roles for plant 2007' }));
  fireEvent.click(screen.getByRole('checkbox', { name: 'Create DMR — Roles for plant 2007' }));
  expect(screen.getByRole('checkbox', { name: 'Approver — Roles for plant 2007' })).toBeChecked();
  fireEvent.keyDown(screen.getByRole('checkbox', { name: 'Approver — Roles for plant 2007' }), { key: 'Escape' });
  fireEvent.click(screen.getByRole('button', { name: 'Save' }));
  await waitFor(() => expect(save).toHaveBeenCalled());
  const pairs = save.mock.calls[0][1].roles;
  expect(pairs).toEqual([{ plant_id: '2007', role_id: 'Approver' }, { plant_id: '2007', role_id: 'Create DMR' }, { plant_id: '2008', role_id: 'Create DMR' }]);
  await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
  view.rerender(<UsersTab {...props} users={[{ ...user, roles: pairs }]} />);
  fireEvent.click(screen.getByRole('button', { name: 'Edit user' }));
  fireEvent.click(screen.getByRole('button', { name: 'Roles for plant 2007' }));
  expect(screen.getByRole('checkbox', { name: 'Create DMR — Roles for plant 2007' })).toBeChecked();
  expect(screen.getByRole('checkbox', { name: 'Approver — Roles for plant 2007' })).toBeChecked();
});

it('bulk clears and reselects plants without restoring removed assignments', async () => {
  render(<UsersTab users={[user]} plants={plants} roles={roles} loading={false} reload={vi.fn()} />);
  fireEvent.click(screen.getByRole('button', { name: 'Edit user' }));
  fireEvent.click(screen.getByRole('button', { name: 'User plants' }));
  fireEvent.click(screen.getByRole('button', { name: 'Unselect all' }));
  expect(screen.getByRole('checkbox', { name: '2007 — User plants' })).not.toBeChecked();
  fireEvent.click(screen.getByRole('button', { name: 'Select all' }));
  expect(screen.getByRole('checkbox', { name: '2007 — User plants' })).toBeChecked();
  expect(screen.getByRole('checkbox', { name: '2008 — User plants' })).toBeChecked();
  fireEvent.keyDown(screen.getByRole('checkbox', { name: '2008 — User plants' }), { key: 'Escape' });
  fireEvent.click(screen.getByRole('button', { name: 'Save' }));
  expect(save).not.toHaveBeenCalled();
  for (const plant of ['2007', '2008']) {
    fireEvent.click(screen.getByRole('button', { name: `Roles for plant ${plant}` }));
    expect(screen.getByRole('checkbox', { name: `Approver — Roles for plant ${plant}` })).not.toBeChecked();
    fireEvent.click(screen.getByRole('button', { name: 'Select all' }));
    fireEvent.keyDown(screen.getByRole('checkbox', { name: `Approver — Roles for plant ${plant}` }), { key: 'Escape' });
  }
  fireEvent.click(screen.getByRole('button', { name: 'Save' }));
  await waitFor(() => expect(save).toHaveBeenCalledOnce());
  expect(save.mock.calls[0][1].roles).toEqual([
    { plant_id: '2007', role_id: 'Create DMR' }, { plant_id: '2007', role_id: 'Approver' },
    { plant_id: '2008', role_id: 'Create DMR' }, { plant_id: '2008', role_id: 'Approver' },
  ]);
});

it('bulk clears roles from every plant and saves only explicitly reassigned roles', async () => {
  render(<UsersTab users={[user]} plants={plants} roles={roles} loading={false} reload={vi.fn()} />);
  fireEvent.click(screen.getByRole('button', { name: 'Edit user' }));
  fireEvent.click(screen.getByRole('button', { name: 'User roles' }));
  fireEvent.click(screen.getByRole('button', { name: 'Unselect all' }));
  fireEvent.click(screen.getByRole('button', { name: 'Select all' }));
  fireEvent.click(screen.getByRole('checkbox', { name: 'Approver — User roles' }));
  expect(screen.getByRole('checkbox', { name: 'Create DMR — User roles' })).toBeChecked();
  fireEvent.keyDown(screen.getByRole('checkbox', { name: 'Create DMR — User roles' }), { key: 'Escape' });
  for (const plant of ['2007', '2008']) {
    fireEvent.click(screen.getByRole('button', { name: `Roles for plant ${plant}` }));
    expect(screen.getByRole('checkbox', { name: `Create DMR — Roles for plant ${plant}` })).not.toBeChecked();
    fireEvent.click(screen.getByRole('button', { name: 'Select all' }));
    fireEvent.keyDown(screen.getByRole('checkbox', { name: `Create DMR — Roles for plant ${plant}` }), { key: 'Escape' });
  }
  fireEvent.click(screen.getByRole('button', { name: 'Save' }));
  await waitFor(() => expect(save).toHaveBeenCalledOnce());
  expect(save.mock.calls[0][1].roles).toEqual([{ plant_id: '2007', role_id: 'Create DMR' }, { plant_id: '2008', role_id: 'Create DMR' }]);
});