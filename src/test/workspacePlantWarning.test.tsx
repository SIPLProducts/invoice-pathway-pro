import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { focusWorkspacePlant, preservesReceiptOnPlantChange, workspacePageKey, workspaceBusy, useWorkspaceEdits } from '@/lib/workspaceEdits';
import { WorkspaceSelectors } from '@/components/WorkspaceSelectors';
import type { UserScope } from '@/lib/userScope';

const mocks = vi.hoisted(() => ({ role: 'Admin', change: vi.fn() }));
vi.mock('@/lib/auth', () => ({ useAuth: () => ({ plants: [{ id: 'p', code: '2007', name: 'Invoice Plant' }], selectablePlants: [{ id: 'p', code: '2007', name: 'Invoice Plant' }], selectedPlants: [{ id: 'p', code: '2007', name: 'Invoice Plant' }], selectedPlant: { id: 'p', code: '2007', name: 'Invoice Plant' }, selectedRole: { id: 'r', name: mocks.role }, availableRoles: [{ id: 'r', name: mocks.role }], selectPlant: mocks.change, selectPlants: mocks.change, selectRole: mocks.change, loading: false }) }));
afterEach(() => { cleanup(); vi.clearAllMocks(); });
const scope: UserScope = { userId: 'u', ready: true, role: { id: 'r', name: 'Admin', is_master: true }, plant: { id: 'p1', code: '2008', name: 'Current' } };
const matching = { ...scope, plant: { id: 'p2', code: '2007', name: 'Invoice' } };
describe('receipt workspace preservation', () => {
  it.each(['Admin', 'Approver'])('keeps normal navbar controls for %s while retaining the focus action', role => {
    mocks.role = role;
    render(<WorkspaceSelectors beforeChange={async () => false} />);
    const plant = screen.getByLabelText('Workspace Plant');
    expect(plant).not.toHaveAttribute('aria-invalid', 'true');
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
    Element.prototype.scrollIntoView = vi.fn();
    act(() => focusWorkspacePlant());
    expect(plant).toHaveFocus();
    expect(mocks.change).not.toHaveBeenCalled();
  });
  it('preserves receipt-create and OCR Plant switches', () => {
    expect(preservesReceiptOnPlantChange('/dmr/new', 'plant')).toBe(true);
    expect(preservesReceiptOnPlantChange('/ocr', 'plant')).toBe(true);
    expect(preservesReceiptOnPlantChange('/dmr/new', 'role')).toBe(false);
    expect(preservesReceiptOnPlantChange('/ocr', 'role')).toBe(false);
    for (const path of ['/grn/new', '/ses/new', '/dmr/update']) expect(preservesReceiptOnPlantChange(path, 'plant')).toBe(false);
  });
  it.each(['/dmr/new', '/ocr'])('retains edited local state for single and multiple selected plants on %s', (path) => {
    const Form = ({ current }: { current: UserScope }) => <div key={workspacePageKey(path, current)}><input aria-label="Invoice" defaultValue="OCR value" /></div>;
    const view = render(<Form current={scope} />);
    fireEvent.change(screen.getByLabelText('Invoice'), { target: { value: 'Manual edit' } });
    view.rerender(<Form current={matching} />);
    expect(screen.getByLabelText('Invoice')).toHaveValue('Manual edit');
    view.rerender(<Form current={{ ...matching, plants: [scope.plant!, matching.plant] }} />);
    expect(screen.getByLabelText('Invoice')).toHaveValue('Manual edit');
  });
  it('still isolates users, roles, readiness and other screen scopes', () => {
    for (const changed of [{ ...scope, userId: 'other' }, { ...scope, role: { ...scope.role!, id: 'other' } }, { ...scope, ready: false }]) {
      expect(workspacePageKey('/dmr/new', changed)).not.toBe(workspacePageKey('/dmr/new', scope));
    }
    expect(workspacePageKey('/grn/new', matching)).not.toBe(workspacePageKey('/grn/new', scope));
    expect(workspacePageKey('/dmr/new', null)).not.toBe(workspacePageKey('/dmr/new', scope));
  });
  it('retains busy protection and releases it on exit', () => {
    function Operation() { useWorkspaceEdits(true, true); return null; }
    const view = render(<Operation />);
    expect(workspaceBusy()).toBe(true);
    view.unmount();
    expect(workspaceBusy()).toBe(false);
  });
});
