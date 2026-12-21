import { describe, expect, it } from 'vitest';
import { splitPoItemRefresh } from '@/lib/dmrPoReplacement';
import type { FieldDef } from '@/lib/sapApisStore';
const field = (key: string): FieldDef => ({ key, label: key, type: 'number' });
describe('PO reference/write separation', () => {
  it('previews only unconfigured Open Qty and retains other unsupported changes for blocking', () => {
    expect(splitPoItemRefresh({ OpenQty: 10, Material: 'NEW' }, [], { OpenQty: 2, Material: 'OLD' })).toEqual({ write: { Material: 'NEW' }, preview: { OpenQty: 10 } });
  });
  it('keeps explicitly allowed zero Open Qty writable under the returned key', () => {
    expect(splitPoItemRefresh({ OpenQty: 0 }, [field('open_quantity')], { OpenQty: 2 })).toEqual({ write: { OpenQty: 0 }, preview: {} });
  });
  it('does not guess between ambiguous configured aliases', () => {
    expect(splitPoItemRefresh({ OpenQty: 10 }, [field('open_quantity'), field('OpenQty')], { OpenQty: 2 })).toEqual({ write: { OpenQty: 10 }, preview: {} });
  });
  it('does not bypass ambiguous returned aliases', () => {
    expect(splitPoItemRefresh({ OpenQty: 10 }, [], { OpenQty: 2, OpenQuantity: 3 })).toEqual({ write: { OpenQty: 10 }, preview: {} });
  });
});
