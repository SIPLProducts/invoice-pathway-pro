import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { OcrCaptureCard } from '@/components/OcrCaptureCard';
const mocks = vi.hoisted(() => ({ invoke: vi.fn(), compose: vi.fn(), extracted: vi.fn() }));
vi.mock('@/integrations/supabase/client', () => ({ supabase: { functions: { invoke: mocks.invoke } } }));
vi.mock('@/lib/ocrDocuments', async original => ({ ...await original<typeof import('@/lib/ocrDocuments')>(), composeOcrDocument: mocks.compose }));
const a = new File(['a'], 'first.jpg', { type: 'image/jpeg' }); const b = new File(['b'], 'second.png', { type: 'image/png' });
function mount() { render(<OcrCaptureCard headerFields={[{ key: 'Invoice', type: 'string', label: 'Invoice' }]} itemFields={[]} onExtracted={mocks.extracted} />); }
beforeEach(() => { vi.stubGlobal('URL', Object.assign(URL, { createObjectURL: vi.fn(() => 'blob:preview'), revokeObjectURL: vi.fn() })); mocks.compose.mockResolvedValue(new File(['combined'], 'pages.pdf', { type: 'application/pdf' })); mocks.invoke.mockResolvedValue({ data: { header: { Invoice: 'INV123' }, items: [], confidence: {} }, error: null }); });
afterEach(() => { cleanup(); vi.clearAllMocks(); });
describe('multiple invoice photos', () => {
  it('appends repeated camera photos, ignores cancellation, and sends all originals in one extraction', async () => {
    mount(); const camera = screen.getByLabelText('Take invoice photos');
    fireEvent.change(camera, { target: { files: [a] } }); fireEvent.change(camera, { target: { files: [] } }); fireEvent.change(camera, { target: { files: [b] } });
    fireEvent.click(screen.getByRole('button', { name: 'Extract with AI' }));
    await waitFor(() => expect(mocks.extracted).toHaveBeenCalledTimes(1));
    expect(mocks.compose).toHaveBeenCalledWith([a,b]); expect(mocks.invoke).toHaveBeenCalledTimes(1);
    expect(mocks.extracted.mock.calls[0][0].files).toEqual([a,b]); expect(mocks.extracted.mock.calls[0][0].header).toEqual({ Invoice: 'INV123' });
  });
  it('supports multi-file selection and ordered extraction after individual removal', async () => {
    mount(); fireEvent.change(screen.getByLabelText('Upload invoice pages'), { target: { files: [a,b] } });
    fireEvent.click(screen.getByRole('button', { name: 'Move page 2 earlier' })); fireEvent.click(screen.getByRole('button', { name: 'Remove page 2' }));
    fireEvent.click(screen.getByRole('button', { name: 'Extract with AI' }));
    await waitFor(() => expect(mocks.extracted).toHaveBeenCalledTimes(1)); expect(mocks.compose).toHaveBeenCalledWith([b]);
  });
  it('keeps selected originals available for retry after OCR failure', async () => {
    mocks.invoke.mockResolvedValueOnce({ data: null, error: { message: 'Temporary failure' } });
    mount(); fireEvent.change(screen.getByLabelText('Upload invoice pages'), { target: { files: [a,b] } });
    fireEvent.click(screen.getByRole('button', { name: 'Extract with AI' })); await waitFor(() => expect(mocks.invoke).toHaveBeenCalledTimes(1));
    await waitFor(() => expect(screen.getByRole('button', { name: 'Extract with AI' })).not.toBeDisabled());
    fireEvent.click(screen.getByRole('button', { name: 'Extract with AI' })); await waitFor(() => expect(mocks.extracted).toHaveBeenCalledTimes(1));
    expect(mocks.extracted.mock.calls[0][0].files).toEqual([a,b]);
  });
});
