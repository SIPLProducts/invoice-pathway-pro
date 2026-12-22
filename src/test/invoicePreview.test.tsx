import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { DmrAttachmentsDialog } from '@/components/DmrAttachmentsDialog';
const mocks = vi.hoisted(() => ({ load: vi.fn(), view: vi.fn(), download: vi.fn(), error: vi.fn() }));
vi.mock('@/lib/dmrAttachments', () => ({ loadInvoiceAttachments: mocks.load, invoiceViewUrl: mocks.view, downloadInvoice: mocks.download }));
vi.mock('sonner', () => ({ toast: { error: mocks.error } }));
const row = { id: 'a1', gate_id: 'DR1', file_name: 'invoice.pdf', mime_type: 'application/pdf', size_bytes: 100, created_at: '2026-12-22T06:00:00Z' };
beforeEach(() => { vi.clearAllMocks(); mocks.load.mockResolvedValue([row]); mocks.view.mockResolvedValue('blob:invoice'); mocks.download.mockResolvedValue(undefined); Object.defineProperty(URL, 'revokeObjectURL', { configurable: true, value: vi.fn() }); });
afterEach(cleanup);
it('shows a local preview and releases it on returning to attachments or closing', async () => {
  const rendered = render(<DmrAttachmentsDialog gateId="DR1" onClose={vi.fn()} />);
  fireEvent.click(await screen.findByRole('button', { name: /^View$/ }));
  expect(await screen.findByTitle('Invoice preview — invoice.pdf')).toHaveAttribute('src', 'blob:invoice');
  expect(mocks.view).toHaveBeenCalledWith(row);
  fireEvent.click(screen.getByRole('button', { name: 'Back to attachments' }));
  expect(URL.revokeObjectURL).toHaveBeenCalledWith('blob:invoice');
  fireEvent.click(screen.getByRole('button', { name: /^View$/ }));
  await screen.findByTitle('Invoice preview — invoice.pdf');
  rendered.unmount();
  expect(URL.revokeObjectURL).toHaveBeenCalledTimes(2);
});
it('retains the list on a failed view and permits retry without navigation', async () => {
  mocks.view.mockRejectedValueOnce(new Error('Denied'));
  render(<DmrAttachmentsDialog gateId="DR1" onClose={vi.fn()} />);
  fireEvent.click(await screen.findByRole('button', { name: /^View$/ }));
  await waitFor(() => expect(mocks.error).toHaveBeenCalled());
  expect(screen.queryByTitle('Invoice preview — invoice.pdf')).not.toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: /^View$/ }));
  await screen.findByTitle('Invoice preview — invoice.pdf');
});
it('releases a pending preview when the dialog closes before the file arrives', async () => {
  let resolve!: (url: string) => void;
  mocks.view.mockReturnValue(new Promise<string>(r => { resolve = r; }));
  const rendered = render(<DmrAttachmentsDialog gateId="DR1" onClose={vi.fn()} />);
  fireEvent.click(await screen.findByRole('button', { name: /^View$/ }));
  rendered.unmount(); resolve('blob:late');
  await waitFor(() => expect(URL.revokeObjectURL).toHaveBeenCalledWith('blob:late'));
});
it('shows image previews and downloads the exact receipt attachment', async () => {
  mocks.load.mockResolvedValue([{ ...row, mime_type: 'image/png', file_name: 'invoice.png' }]);
  render(<DmrAttachmentsDialog gateId="DR1" onClose={vi.fn()} />);
  fireEvent.click(await screen.findByRole('button', { name: /^View$/ }));
  expect(await screen.findByRole('img', { name: 'invoice.png' })).toHaveAttribute('src', 'blob:invoice');
  fireEvent.click(screen.getByRole('button', { name: /^Download$/ }));
  await screen.findByRole('button', { name: 'Download started' });
  expect(mocks.download.mock.calls[0][0].gate_id).toBe('DR1');
});
it('shows an honest empty state and retries attachment read errors', async () => {
  mocks.load.mockRejectedValueOnce(new Error('Denied')).mockResolvedValueOnce([]);
  render(<DmrAttachmentsDialog gateId="DR1" onClose={vi.fn()} />);
  await screen.findByRole('alert');
  fireEvent.click(screen.getByRole('button', { name: 'Retry' }));
  await screen.findByText('No invoice attachments saved for this receipt.');
});
