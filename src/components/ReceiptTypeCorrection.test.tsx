import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
const mocks = vi.hoisted(() => ({ read: vi.fn(), command: vi.fn(), confirm: vi.fn(), success: vi.fn(), error: vi.fn(), notify: vi.fn() }));
vi.mock('@/integrations/supabase/client', () => ({ supabase: { from: () => ({ select: () => ({ eq: () => ({ maybeSingle: mocks.read }) }) }) } }));
vi.mock('@/lib/dmrPlantCommands', () => ({ dmrPlantCommand: mocks.command }));
vi.mock('@/lib/alerts', () => ({ confirmAction: mocks.confirm, alertSuccess: mocks.success, alertError: mocks.error }));
vi.mock('@/lib/receiptUpdates', () => ({ notifyReceiptUpdate: mocks.notify, useReceiptUpdates: vi.fn() }));
import { ReceiptTypeCorrection } from './ReceiptTypeCorrection';
beforeEach(() => { vi.resetAllMocks(); Element.prototype.scrollIntoView = vi.fn(); mocks.read.mockResolvedValue({ data: { receipt_type: 'DMR' }, error: null }); mocks.confirm.mockResolvedValue(true); mocks.command.mockResolvedValue({ gateId: '2007260128', receiptType: 'DSR' }); });
afterEach(cleanup);
async function select(type: string) { fireEvent.click(await screen.findByRole('combobox', { name: 'Receipt type' })); fireEvent.click(await screen.findByRole('option', { name: new RegExp(`^${type}$`) })); }
it.each(['DSR','DER'])('corrects DMR to %s using the verified command and reads back the saved type', async type => {
  render(<ReceiptTypeCorrection gateId="2007260128" editable />);
  await screen.findByText('Saved type: DMR'); await select(type);
  fireEvent.click(screen.getByRole('button', { name: 'Save type' }));
  await screen.findByText(`Saved type: ${type}`);
  expect(mocks.command).toHaveBeenCalledExactlyOnceWith({ action: 'correctType', gateId: '2007260128', expectedType: 'DMR', receiptType: type });
  expect(mocks.notify).toHaveBeenCalledTimes(1);
});
it('discard makes no correction', async () => {
  mocks.confirm.mockResolvedValue(false); render(<ReceiptTypeCorrection gateId="2007260128" editable />);
  await screen.findByText('Saved type: DMR'); await select('DSR'); fireEvent.click(screen.getByRole('button', { name: 'Save type' }));
  await waitFor(() => expect(screen.getByRole('button', { name: 'Save type' })).toBeDisabled());
  expect(mocks.command).not.toHaveBeenCalled();
});
it('server denial preserves DMR and displays the exact reason', async () => {
  mocks.command.mockRejectedValue(new Error('Receipt has approval history')); render(<ReceiptTypeCorrection gateId="2007260128" editable />);
  await screen.findByText('Saved type: DMR'); await select('DSR'); fireEvent.click(screen.getByRole('button', { name: 'Save type' }));
  await waitFor(() => expect(mocks.error).toHaveBeenCalledWith('Receipt type not changed', 'Receipt has approval history'));
  expect(screen.getByText('Saved type: DMR')).toBeInTheDocument(); expect(mocks.notify).not.toHaveBeenCalled();
});
it('no Change access cannot change the saved type', async () => {
  render(<ReceiptTypeCorrection gateId="2007260128" editable={false} />); await screen.findByText('Saved type: DMR');
  expect(screen.getByRole('button', { name: 'Save type' })).toBeDisabled(); expect(screen.getByRole('combobox')).toBeDisabled(); expect(mocks.command).not.toHaveBeenCalled();
});