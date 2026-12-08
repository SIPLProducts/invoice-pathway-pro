import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { DmrRegistrationButton } from '@/components/DmrRegistrationButton';

const mocks = vi.hoisted(() => ({ isMaster: true, command: vi.fn(), notify: vi.fn(), success: vi.fn() }));
vi.mock('@/lib/auth', () => ({ useAuth: () => ({ isMaster: mocks.isMaster }) }));
vi.mock('@/lib/dmrRegistration', () => ({ registrationCommand: mocks.command }));
vi.mock('@/lib/receiptUpdates', () => ({ notifyReceiptUpdate: mocks.notify }));
vi.mock('sonner', () => ({ toast: { success: mocks.success } }));
afterEach(cleanup);
beforeEach(() => { vi.clearAllMocks(); mocks.isMaster = true; });

describe('confirmed Unknown-to-DMR update', () => {
  it('sends only the issued preview token and refreshes after confirmed success', async () => {
    const changed = vi.fn();
    mocks.command.mockResolvedValueOnce({ previewId: 'server-token', count: 1, gateIds: ['2007260081'] }).mockResolvedValueOnce({ registered: 1 });
    render(<DmrRegistrationButton onRegistered={changed} />);
    fireEvent.click(screen.getByRole('button', { name: 'Update Unknown to DMR' }));
    await waitFor(() => expect(screen.getByRole('button', { name: 'Confirm DMR update' })).not.toBeDisabled());
    expect(mocks.command).toHaveBeenCalledTimes(1);
    expect(changed).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole('button', { name: 'Confirm DMR update' }));
    await waitFor(() => expect(changed).toHaveBeenCalledTimes(1));
    expect(mocks.command.mock.calls).toEqual([[{ action: 'preview' }], [{ action: 'register', previewId: 'server-token' }]]);
    expect(mocks.notify).toHaveBeenCalledTimes(1);
  });

  it('does not refresh or announce success after a failed confirmation', async () => {
    const changed = vi.fn();
    mocks.command.mockResolvedValueOnce({ previewId: 'expired-token', count: 1, gateIds: ['2007260081'] }).mockRejectedValueOnce(new Error('Preview expired'));
    render(<DmrRegistrationButton onRegistered={changed} />);
    fireEvent.click(screen.getByRole('button', { name: 'Update Unknown to DMR' }));
    await waitFor(() => expect(screen.getByRole('button', { name: 'Confirm DMR update' })).not.toBeDisabled());
    fireEvent.click(screen.getByRole('button', { name: 'Confirm DMR update' }));
    await waitFor(() => expect(screen.getByRole('button', { name: 'Preview again' })).toBeEnabled());
    expect(changed).not.toHaveBeenCalled();
    expect(mocks.notify).not.toHaveBeenCalled();
    expect(mocks.success).not.toHaveBeenCalled();
  });

  it('does not send an update for an empty verified preview', async () => {
    mocks.command.mockResolvedValueOnce({ previewId: 'empty-token', count: 0, gateIds: [] });
    render(<DmrRegistrationButton onRegistered={vi.fn()} />);
    fireEvent.click(screen.getByRole('button', { name: 'Update Unknown to DMR' }));
    await waitFor(() => expect(mocks.command).toHaveBeenCalledTimes(1));
    expect(screen.getByRole('button', { name: 'Confirm DMR update' })).toBeDisabled();
    expect(mocks.command).toHaveBeenCalledWith({ action: 'preview' });
  });

  it('does not offer classification updates to non-administrators', () => {
    mocks.isMaster = false;
    render(<DmrRegistrationButton onRegistered={vi.fn()} />);
    expect(screen.queryByRole('button')).toBeNull();
    expect(mocks.command).not.toHaveBeenCalled();
  });
});