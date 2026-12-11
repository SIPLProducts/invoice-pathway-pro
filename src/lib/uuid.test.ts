import { describe, expect, it } from 'vitest';
import { newUuid } from './uuid';

const V4 = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;
const insecure: Pick<Crypto, 'getRandomValues'> = { getRandomValues: (array) => globalThis.crypto.getRandomValues(array) };

describe('newUuid', () => {
  it('uses the native generator when the browser provides it', () => {
    expect(newUuid({ ...insecure, randomUUID: () => 'native-id' })).toBe('native-id');
  });
  it('creates valid, distinct v4 identifiers on plain-HTTP origins without randomUUID', () => {
    const ids = new Set(Array.from({ length: 200 }, () => newUuid(insecure)));
    expect(ids.size).toBe(200);
    for (const id of ids) expect(id).toMatch(V4);
  });
  it('refuses to invent identifiers without a secure random source', () => {
    expect(() => newUuid({} as never)).toThrow('secure identifiers');
  });
});
