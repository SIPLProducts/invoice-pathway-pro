import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { DmrOcrFiles } from '@/components/DmrOcrFiles';

afterEach(() => { cleanup(); vi.unstubAllGlobals(); });
describe('local OCR original viewing', () => {
  it('opens the selected exact original in a popup and offers the same local file in a new tab', async () => {
    vi.stubGlobal('URL', Object.assign(URL, { createObjectURL: vi.fn().mockReturnValueOnce('blob:pdf').mockReturnValueOnce('blob:photo'), revokeObjectURL: vi.fn() }));
    const pdf = new File(['pdf original'], 'invoice.pdf', { type: 'application/pdf' });
    const image = new File(['image original'], 'photo.png', { type: 'image/png' });
    render(<DmrOcrFiles files={[pdf, image]} error="" />);
    await waitFor(() => expect(screen.getByRole('button', { name: 'View invoice.pdf in popup' })).toBeInTheDocument());
    const link = screen.getByRole('link', { name: 'Open invoice.pdf in new tab' });
    expect(link).toHaveAttribute('href', 'blob:pdf');
    expect(link).toHaveAttribute('target', '_blank');
    expect(link).toHaveAttribute('rel', 'noopener noreferrer');
    fireEvent.click(screen.getByRole('button', { name: 'View invoice.pdf in popup' }));
    const dialog = screen.getByRole('dialog', { name: 'invoice.pdf' });
    expect(within(dialog).getByLabelText('PDF preview of invoice.pdf')).toHaveAttribute('data', 'blob:pdf');
    expect(within(dialog).getByRole('link', { name: 'Open in new tab' })).toHaveAttribute('href', 'blob:pdf');
    fireEvent.click(within(dialog).getByRole('button', { name: 'Close preview' }));
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'View photo.png in popup' }));
    expect(screen.getByRole('img', { name: 'photo.png' })).toHaveAttribute('src', 'blob:photo');
  });
  it('prepares every exact original locally and releases previews on replacement and exit', async () => {
    const create = vi.fn().mockReturnValueOnce('blob:pdf').mockReturnValueOnce('blob:photo').mockReturnValueOnce('blob:replacement');
    const revoke = vi.fn();
    vi.stubGlobal('URL', Object.assign(URL, { createObjectURL: create, revokeObjectURL: revoke }));
    const pdf = new File(['exact pdf original'], 'invoice.pdf', { type: 'application/pdf' });
    const photo = new File(['exact image original'], 'photo.png', { type: 'image/png' });
    const replacement = new File(['replacement'], 'other.pdf', { type: 'application/pdf' });
    const mounted = render(<DmrOcrFiles files={[pdf, photo]} error="" />);
    await waitFor(() => expect(create.mock.calls).toEqual([[pdf], [photo]]));
    mounted.rerender(<DmrOcrFiles files={[replacement]} error="" />);
    await waitFor(() => expect(revoke.mock.calls).toEqual([['blob:pdf'], ['blob:photo']]));
    expect(create).toHaveBeenLastCalledWith(replacement);
    mounted.unmount();
    expect(revoke).toHaveBeenLastCalledWith('blob:replacement');
  });
  it('creates no previews for manual entry without OCR originals', () => {
    const create = vi.fn();
    vi.stubGlobal('URL', Object.assign(URL, { createObjectURL: create, revokeObjectURL: vi.fn() }));
    render(<DmrOcrFiles files={[]} error="" />);
    expect(create).not.toHaveBeenCalled();
  });
});