import { cleanup, render, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { DmrOcrFiles } from '@/components/DmrOcrFiles';

afterEach(() => { cleanup(); vi.unstubAllGlobals(); });
describe('local OCR original viewing', () => {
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