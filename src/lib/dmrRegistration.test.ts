import { beforeEach, describe, expect, it, vi } from 'vitest';
import { verifiedDmrIds } from '../../supabase/functions/_shared/dmrRegistration';
import { registrationCommand } from './dmrRegistration';
const mocks = vi.hoisted(() => ({ invoke: vi.fn() }));
vi.mock('@/integrations/supabase/client', () => ({ supabase: { functions: { invoke: mocks.invoke } } }));

describe('verified existing DMR identifiers', () => {
  it('preserves the confirmed DMR 2007260081 and leading zeros', () => {
    expect(verifiedDmrIds([{ GateId: '2007260081' }, { GateId: '000001' }], 'gate_id')).toEqual(['000001', '2007260081']);
  });
  it('deduplicates expanded records without inventing another receipt', () => {
    expect(verifiedDmrIds([{ GateId: '2007260081' }, { GateId: '2007260081' }], 'gate_id')).toEqual(['2007260081']);
  });
  it('blocks incomplete identifiers rather than registering partial results', () => {
    expect(() => verifiedDmrIds([{ GateId: '2007260081' }, {}], 'gate_id')).toThrow('missing or invalid');
  });
  it('does not guess ambiguous configured identifiers', () => {
    expect(() => verifiedDmrIds([{ GateId: '1', GATE_ID: '2' }], 'gate_id')).toThrow('missing or invalid');
  });
  it('blocks invalid identifiers', () => {
    expect(() => verifiedDmrIds([{ GateId: '../other' }], 'gate_id')).toThrow('missing or invalid');
  });
});

describe('confirmed registration requests', () => {
  beforeEach(() => mocks.invoke.mockReset());
  it('previews without sending browser-supplied receipt IDs', async () => {
    mocks.invoke.mockResolvedValue({ data: { previewId: 'token', count: 1, gateIds: ['2007260081'] }, error: null });
    await registrationCommand({ action: 'preview' });
    expect(mocks.invoke).toHaveBeenCalledWith('register-existing-dmrs', { body: { action: 'preview' } });
  });
  it('confirms only the server-issued preview token', async () => {
    mocks.invoke.mockResolvedValue({ data: { registered: 1 }, error: null });
    await registrationCommand({ action: 'register', previewId: 'token' });
    expect(mocks.invoke).toHaveBeenCalledWith('register-existing-dmrs', { body: { action: 'register', previewId: 'token' } });
  });
  it('rejects an incomplete preview instead of permitting partial confirmation', async () => {
    mocks.invoke.mockResolvedValue({ data: { previewId: 'token', count: 2, gateIds: ['2007260081'] }, error: null });
    await expect(registrationCommand({ action: 'preview' })).rejects.toThrow();
  });
  it('rejects duplicate preview identities', async () => {
    mocks.invoke.mockResolvedValue({ data: { previewId: 'token', count: 2, gateIds: ['2007260081', '2007260081'] }, error: null });
    await expect(registrationCommand({ action: 'preview' })).rejects.toThrow();
  });
  it('does not claim success without a confirmed registered count', async () => {
    mocks.invoke.mockResolvedValue({ data: {}, error: null });
    await expect(registrationCommand({ action: 'register', previewId: 'token' })).rejects.toThrow();
  });
});