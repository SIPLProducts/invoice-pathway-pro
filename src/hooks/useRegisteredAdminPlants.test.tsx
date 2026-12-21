import { act, cleanup, renderHook, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { readRegisteredAdminPlants, useRegisteredAdminPlants } from './useRegisteredAdminPlants';

const { read, range } = vi.hoisted(() => ({ read: vi.fn(), range: vi.fn() }));
vi.mock('@/lib/auth', () => ({ useAuth: () => ({ user: { id: 'admin' } }) }));
vi.mock('@/integrations/supabase/client', () => ({ supabase: { from: () => ({ select: () => ({ is: () => ({ order: () => ({ order: () => ({ range: (start: number, end: number) => { range(start, end); return { abortSignal: read }; } }) }) }) }) }) } }));
const first = { id: 'one', code: '2007', name: '2007', status: 'active', deleted_at: null };
const added = { ...first, id: 'new', code: '0056', name: '0056' };
beforeEach(() => { vi.clearAllMocks(); read.mockResolvedValue({ data: [], error: null }); });
afterEach(cleanup);
it('reads beyond a short capped page without skipping registered plants', async () => {
  read.mockResolvedValueOnce({ data: [first], error: null }).mockResolvedValueOnce({ data: [added], error: null });
  expect(await readRegisteredAdminPlants(new AbortController().signal)).toEqual([first, added]);
  expect(range.mock.calls).toEqual([[0, 499], [1, 500], [2, 501]]);
});
it('does not return a partial registered list when a later page fails', async () => {
  read.mockResolvedValueOnce({ data: [first], error: null }).mockResolvedValueOnce({ data: null, error: new Error('Plant access failed') });
  await expect(readRegisteredAdminPlants(new AbortController().signal)).rejects.toThrow('Plant access failed');
});
it('refreshes registration after the user-popup event without SAP or a browser reload', async () => {
  read.mockResolvedValueOnce({ data: [first], error: null });
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  const view = renderHook(() => useRegisteredAdminPlants(true), { wrapper: ({ children }) => <QueryClientProvider client={client}>{children}</QueryClientProvider> });
  await waitFor(() => expect(view.result.current.plants).toEqual([first]));
  read.mockResolvedValueOnce({ data: [first, added], error: null });
  act(() => window.dispatchEvent(new Event('dmr-plants-changed')));
  await waitFor(() => expect(view.result.current.plants).toEqual([first, added]));
  expect(view.result.current.error).toBe('');
  view.unmount(); client.clear();
});
it('reports failed registered reads and does not invent choices', async () => {
  read.mockResolvedValue({ data: null, error: new Error('Plant access failed') });
  const client = new QueryClient();
  const view = renderHook(() => useRegisteredAdminPlants(true), { wrapper: ({ children }) => <QueryClientProvider client={client}>{children}</QueryClientProvider> });
  await waitFor(() => expect(view.result.current.error).toBe('Plant access failed'));
  expect(view.result.current.plants).toEqual([]);
  view.unmount(); client.clear();
});