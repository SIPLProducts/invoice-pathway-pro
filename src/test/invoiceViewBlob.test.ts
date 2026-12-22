import { beforeEach, expect, it, vi } from 'vitest';
import { invoiceViewUrl, type InvoiceAttachment } from '@/lib/dmrAttachments';
const mocks = vi.hoisted(() => ({ download: vi.fn(), from: vi.fn() }));
vi.mock('@/integrations/supabase/client', () => ({ supabase: { storage: { from: mocks.from } } }));
const row = { object_path: 'owner/file/invoice', file_name: 'invoice.pdf' } as InvoiceAttachment;
beforeEach(() => { vi.clearAllMocks(); mocks.from.mockReturnValue({ download: mocks.download }); Object.defineProperty(URL, 'createObjectURL', { configurable: true, value: vi.fn(() => 'blob:local') }); });
it('downloads through private storage and returns only a local object URL', async () => {
  const file = new Blob(['%PDF-1.7'], { type: 'application/pdf' });
  mocks.download.mockResolvedValue({ data: file, error: null });
  expect(await invoiceViewUrl(row)).toBe('blob:local');
  expect(mocks.from).toHaveBeenCalledWith('dmr-invoices');
  expect(mocks.download).toHaveBeenCalledWith(row.object_path);
  expect(URL.createObjectURL).toHaveBeenCalledWith(file);
});
it('preserves access denial and never creates a local preview on error', async () => {
  const error = new Error('Access denied'); mocks.download.mockResolvedValue({ error });
  await expect(invoiceViewUrl(row)).rejects.toBe(error);
  expect(URL.createObjectURL).not.toHaveBeenCalled();
});
it('rejects an app HTML fallback instead of presenting it as an invoice', async () => {
  mocks.download.mockResolvedValue({ data: new Blob(['<html>404</html>'], { type: 'text/html' }), error: null });
  await expect(invoiceViewUrl(row)).rejects.toThrow('Choose a PDF');
  expect(URL.createObjectURL).not.toHaveBeenCalled();
});
