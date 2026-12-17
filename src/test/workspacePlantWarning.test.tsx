import { act, cleanup, fireEvent, render, renderHook, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { usePublishPlantWarning, useWorkspacePlantWarning, focusWorkspacePlant } from '@/lib/workspaceEdits';
import { WorkspaceSelectors } from '@/components/WorkspaceSelectors';

const mocks = vi.hoisted(() => ({ role: 'Admin', change: vi.fn() }));
vi.mock('@/lib/auth', () => ({ useAuth: () => ({ plants: [{ id: 'p', code: '2007', name: 'Invoice Plant' }], selectablePlants: [{ id: 'p', code: '2007', name: 'Invoice Plant' }], selectedPlants: [{ id: 'p', code: '2007', name: 'Invoice Plant' }], selectedPlant: { id: 'p', code: '2007', name: 'Invoice Plant' }, selectedRole: { id: 'r', name: mocks.role }, availableRoles: [{ id: 'r', name: mocks.role }], selectPlant: mocks.change, selectPlants: mocks.change, selectRole: mocks.change, loading: false }) }));
afterEach(() => { cleanup(); vi.clearAllMocks(); });
describe('create-screen plant guidance', () => {
  it('publishes updates and removes the warning on resolution and unmount', () => {
    const reader = renderHook(() => useWorkspacePlantWarning());
    const publisher = renderHook(({ message }) => usePublishPlantWarning(message), { initialProps: { message: 'Invoice plant: 2007' } });
    expect(reader.result.current).toBe('Invoice plant: 2007');
    publisher.rerender({ message: '' });
    expect(reader.result.current).toBe('');
    publisher.rerender({ message: 'Different receipt plants' });
    publisher.unmount();
    expect(reader.result.current).toBe('');
  });
  it.each(['Admin', 'Approver'])('highlights only Plant for %s and focuses it without changing the workspace', (role) => {
    mocks.role = role;
    function Warning() { usePublishPlantWarning('Invoice plant: 2007. Select a matching workspace plant.'); return <WorkspaceSelectors beforeChange={async () => false} />; }
    render(<Warning />);
    const plant = screen.getByLabelText('Workspace Plant');
    expect(plant).toHaveAttribute('aria-invalid', 'true');
    expect(plant).toHaveAttribute('aria-describedby', 'workspace-plant-warning');
    expect(screen.getByRole('alert')).toHaveTextContent('Invoice plant: 2007');
    expect(screen.getByLabelText('Workspace Role')).not.toHaveAttribute('aria-invalid', 'true');
    Element.prototype.scrollIntoView = vi.fn();
    act(() => focusWorkspacePlant());
    expect(plant).toHaveFocus();
    expect(mocks.change).not.toHaveBeenCalled();
    fireEvent.click(plant);
    expect(mocks.change).not.toHaveBeenCalled();
  });
});