import { beforeEach, expect, it, vi } from 'vitest';
const mocks = vi.hoisted(() => ({ read: vi.fn(), insert: vi.fn(), body: vi.fn() }));
vi.mock('@/integrations/supabase/client', () => ({ supabase: { from: () => ({
  select: () => ({ abortSignal: mocks.read }),
  insert: (body: unknown) => { mocks.body(body); return { select: () => ({ abortSignal: () => ({ single: mocks.insert }) }) }; },
}) } }));
import { manualPlantCode, registerManualUserPlant, selectableManualPlant } from './manualUserPlant';
const plant = { id: 'plant-1', code: '0056', name: '0056', status: 'active', deleted_at: null };
beforeEach(() => { vi.clearAllMocks(); mocks.read.mockResolvedValue({ data: [], error: null }); mocks.insert.mockResolvedValue({ data: plant, error: null }); });
it('preserves exact trimmed codes and leading zeros', () => { expect(manualPlantCode(' 0056 ')).toBe('0056'); expect(manualPlantCode(' aB01 ')).toBe('aB01'); });
it.each(['', '20 07', 'a'.repeat(129)])('rejects invalid manual code %s', code => expect(() => manualPlantCode(code)).toThrow());
it('selects active existing plant without inserting', async () => { mocks.read.mockResolvedValue({ data: [plant], error: null }); expect(await registerManualUserPlant('0056', new AbortController().signal)).toEqual(plant); expect(mocks.body).not.toHaveBeenCalled(); });
it('registers a new active plant with exact code and no assignment writes', async () => { expect(await registerManualUserPlant(' 0056 ', new AbortController().signal)).toEqual(plant); expect(mocks.body).toHaveBeenCalledExactlyOnceWith({ code: '0056', name: '0056', status: 'active' }); });
it('never reactivates inactive plants', async () => { mocks.read.mockResolvedValue({ data: [{ ...plant, status: 'inactive' }], error: null }); await expect(registerManualUserPlant('0056', new AbortController().signal)).rejects.toThrow('inactive'); expect(mocks.body).not.toHaveBeenCalled(); });
it('fails closed on ambiguous matches', () => expect(() => selectableManualPlant([plant, { ...plant, id: 'other' }], '0056')).toThrow('ambiguous'));
it('propagates plant-create denial without creating local IDs', async () => { mocks.insert.mockResolvedValue({ data: null, error: { code: '42501', message: 'permission denied' } }); await expect(registerManualUserPlant('0056', new AbortController().signal)).rejects.toMatchObject({ code: '42501' }); });
it('resolves concurrent duplicate insertion through fresh registered data', async () => { mocks.read.mockResolvedValueOnce({ data: [], error: null }).mockResolvedValueOnce({ data: [plant], error: null }); mocks.insert.mockResolvedValue({ data: null, error: { code: '23505' } }); expect(await registerManualUserPlant('0056', new AbortController().signal)).toEqual(plant); });
