import { describe, expect, it } from 'vitest';
import { replaceDmrPo, poWritableFields, unsupportedPoFields } from './dmrPoReplacement';
import { buildChangedItemPayload } from '@/components/EditableItemsTable';
import { buildItemsBatchBody } from './itemsBatch';
import type { FieldDef } from './sapApisStore';
const field = (key: string): FieldDef => ({ key, label: key, type: 'string' });
const header = { GateId: '0001', Plant: '2007', Vendor: 'OLD', VendorName: 'Old name', GstNumber: 'OLDGST', PoNumber: 'OLDPO', InvoiceNo: 'INV1', InvoiceDate: '2026-12-21', Quantity: 4, Remarks: 'Keep', EntryType: 'IN' };
const items = [
  { GateId: '0001', ItemNo: '020', PoItem: '00020', PoNumber: 'OLDPO', Material: 'OLD2', MaterialDesc: 'Old 2', Unit: 'EA', PoQuantity: 1, OpenQuantity: 1, Quantity: 7, Weight: 4 },
  { GateId: '0001', ItemNo: '010', PoItem: '00010', PoNumber: 'OLDPO', Material: 'OLD1', MaterialDesc: 'Old 1', Unit: 'EA', PoQuantity: 1, OpenQuantity: 1, Quantity: 3, Remarks: 'Keep' },
];
const lines = [
  { PoItem: '10', Plant: '2007', Vendor: 'NEW', VendorName: 'New name', GstNumber: 'NEWGST', PoNumber: 'NEWPO', Material: 'M1', MaterialDesc: 'One', Unit: 'KG', PoQuantity: 30, OpenQuantity: 20, Quantity: 100, InvoiceNo: 'DONT' },
  { PoItem: '20', Plant: '2007', Vendor: 'NEW', VendorName: 'New name', GstNumber: 'NEWGST', PoNumber: 'NEWPO', Material: 'M2', MaterialDesc: 'Two', Unit: 'KG', PoQuantity: 60, OpenQuantity: 50, Quantity: 100 },
];
describe('Change DMR PO replacement', () => {
  it('replaces populated PO-related headers, preserving invoice and receipt fields', () => {
    const result = replaceDmrPo(header, items, lines, 'NEWPO');
    expect(result.issues).toEqual([]);
    expect(result.headerPatch).toEqual({ Vendor: 'NEW', VendorName: 'New name', GstNumber: 'NEWGST', PoNumber: 'NEWPO' });
    expect({ ...header, ...result.headerPatch }).toMatchObject({ InvoiceNo: 'INV1', InvoiceDate: '2026-12-21', Quantity: 4, Remarks: 'Keep', EntryType: 'IN', GateId: '0001' });
  });
  it('matches reordered PO items while preserving SAP item IDs and entered quantities', () => {
    const result = replaceDmrPo(header, items, lines, 'NEWPO');
    expect(result.itemPatches[0]).toEqual({ PoNumber: 'NEWPO', Material: 'M2', MaterialDesc: 'Two', Unit: 'KG', PoQuantity: 60, OpenQuantity: 50 });
    expect({ ...items[0], ...result.itemPatches[0] }).toMatchObject({ ItemNo: '020', PoItem: '00020', Quantity: 7, Weight: 4 });
    expect(result.itemPatches[1].Material).toBe('M1');
    expect(items[0].Material).toBe('OLD2');
    expect(lines[0].Material).toBe('M1');
  });
  it.each([
    ['missing', [lines[0]]], ['duplicate', [lines[0], lines[1], lines[1]]], ['empty', []],
  ])('refuses partial replacement for %s matches', (_name, fetched) => {
    const result = replaceDmrPo(header, items, fetched, 'NEWPO');
    expect(result.issues.length).toBeGreaterThan(0);
    expect(result.headerPatch).toEqual({}); expect(result.itemPatches).toEqual({});
  });
  it('refuses repeated receipt PO items and a returned different PO', () => {
    expect(replaceDmrPo(header, [items[0], items[0]], lines, 'NEWPO').issues.length).toBeGreaterThan(0);
    expect(replaceDmrPo(header, items, lines, 'OTHER').issues.length).toBeGreaterThan(0);
  });
  it('does not erase missing values or invent absent SAP properties', () => {
    const result = replaceDmrPo(header, [items[0]], [{ PoItem: '20', Plant: '2007', Material: null, Unit: '' }], 'NEWPO');
    expect(result.headerPatch).toEqual({ PoNumber: 'NEWPO' });
    expect(result.itemPatches[0]).toEqual({ PoNumber: 'NEWPO' });
  });
  it('accepts unique aliases, but never guesses ambiguous returned or receipt fields', () => {
    const result = replaceDmrPo({ VendorCode: 'OLD' }, [], [{ Vendor: 'NEW', Material: 'M' }], 'P');
    expect(result.headerPatch).toEqual({ VendorCode: 'NEW' });
    expect(replaceDmrPo({ VENDOR: 'OLD', Vendor: 'OTHER' }, [], [{ VENDOR: 'NEW', Vendor: 'AMBIGUOUS' }], 'P').headerPatch).toEqual({});
  });
  it('refuses inconsistent shared header values', () => {
    const result = replaceDmrPo(header, items, [lines[0], { ...lines[1], Vendor: 'DIFFERENT' }], 'NEWPO');
    expect(result.issues).toContain('PO has inconsistent vendor values.');
    expect(result.headerPatch).toEqual({});
  });
  it('allows only explicit configured PO update fields, preserving actual keys', () => {
    expect(poWritableFields([field('materials_code'), field('uom'), field('po_number')], items[0], 'item').map(f => f.key)).toEqual(['PoNumber', 'Material', 'Unit']);
    expect(unsupportedPoFields({ Material: 'NEW', OpenQuantity: 0 }, [field('materials_code')], items[0], 'item')).toEqual(['OpenQuantity']);
    expect(poWritableFields([{ ...field('vendor'), sendToSap: false }], header, 'header')).toEqual([]);
    expect(poWritableFields([field('GateId'), field('ItemNo'), field('Quantity')], items[0], 'item')).toEqual([]);
  });
  it('compares staged references against originals and sends explicit changed Unit with receipt quantity', () => {
    const row = items[0]; const patch = { Material: 'NEW', Unit: 'KG' };
    const cols = ['GateId', 'ItemNo', 'Material', 'Unit', 'Quantity'].map(path => ({ path, header: path }));
    const initial = Object.fromEntries(Object.entries(row).map(([key, value]) => [key, String(value)]));
    const draft = { ...initial, Material: 'NEW', Unit: 'KG', Quantity: '8', GateId: 'DONT', ItemNo: 'DONT' };
    const changes = buildChangedItemPayload(cols, initial, draft, row, ['Material', 'Unit', 'GateId', 'ItemNo']);
    expect(changes).toEqual({ Material: 'NEW', Unit: 'KG', Quantity: 8 });
    expect(buildItemsBatchBody('0001', [{ ...row, ...patch }], { 0: changes }).items).toEqual([{ item_no: '020', Material: 'NEW', Unit: 'KG', Quantity: 8 }]);
    expect(buildChangedItemPayload(cols, initial, draft, row)).toEqual({ Quantity: 8 });
  });
});
