import { cleanup, render, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { RequirePermission } from '@/components/RequirePermission';
import { firstAccessibleScreen } from '@/lib/screenAccess';

const auth = vi.hoisted(() => ({ loading: false, keys: ['dmr_create'] as string[] }));
vi.mock('@/lib/auth', () => ({ useAuth: () => ({ loading: auth.loading, can: (key: string) => auth.keys.includes(key) }) }));
afterEach(() => { cleanup(); auth.loading = false; auth.keys = ['dmr_create']; });
function openDashboard() {
  return render(<MemoryRouter initialEntries={['/']}><Routes>
    <Route path="/" element={<RequirePermission screen="dashboard"><p>Dashboard content</p></RequirePermission>} />
    <Route path="/dmr/new" element={<RequirePermission screen="dmr_create"><p>Create DMR content</p></RequirePermission>} />
    <Route path="/approvals" element={<p>Approvals content</p>} />
  </Routes></MemoryRouter>);
}
describe('permission-aware landing', () => {
  it('opens Create DMR without Dashboard access or a denial message', async () => {
    openDashboard();
    await waitFor(() => expect(screen.getByText('Create DMR content')).toBeInTheDocument());
    expect(screen.queryByText('No access')).not.toBeInTheDocument();
    expect(screen.queryByText('Dashboard content')).not.toBeInTheDocument();
  });
  it('opens the current role’s Approvals screen instead', async () => {
    auth.keys = ['approvals']; openDashboard();
    await waitFor(() => expect(screen.getByText('Approvals content')).toBeInTheDocument());
  });
  it('keeps Dashboard when authorized', () => {
    auth.keys = ['dashboard', 'dmr_create']; openDashboard();
    expect(screen.getByText('Dashboard content')).toBeInTheDocument();
  });
  it('waits for permissions before choosing a screen', () => {
    auth.loading = true; openDashboard();
    expect(screen.queryByText('Create DMR content')).not.toBeInTheDocument();
    expect(screen.queryByText('No access')).not.toBeInTheDocument();
  });
  it('shows a neutral empty state when the role has no screens', () => {
    auth.keys = []; openDashboard();
    expect(screen.getByText('No screens are assigned to this role.')).toBeInTheDocument();
    expect(screen.queryByText('No access')).not.toBeInTheDocument();
  });
  it('does not invent a landing address from a record-detail grant', () => {
    expect(firstAccessibleScreen(key => key === 'dmr_display')).toBeUndefined();
  });
  it('lands on the specific permitted administration tab', () => {
    expect(firstAccessibleScreen(key => key === 'role_management')).toBe('/admin/users?tab=roles');
  });
});