import { describe, expect, it } from 'vitest';
import { replaceDmrPo, poWritableFields, unsupportedPoFields, matchingPoLine, mergePoDraft } from './dmrPoReplacement';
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


describe('DSR PO line replacement', () => {
  it('replaces all distinct receipt lines referencing one unique PO item without changing IDs or quantities', () => {
    const receipt = [1, 2, 3].map(n => ({ ...items[0], ItemNo: String(n), Quantity: n }));
    const result = replaceDmrPo(header, receipt, [lines[1]], 'NEWPO');
    expect(result.issues).toEqual([]);
    expect(Object.values(result.itemPatches).map(patch => patch.Material)).toEqual(['M2', 'M2', 'M2']);
    expect(receipt.map((r, i) => ({ ...r, ...result.itemPatches[i] })).map(r => [r.ItemNo, r.Quantity])).toEqual([['1', 1], ['2', 2], ['3', 3]]);
  });
  it('matches service identity independent of returned ordering and rejects ambiguity', () => {
    const fetched = [{ ...lines[1], ServiceLineNumber: 'B', Material: 'B' }, { ...lines[1], ServiceLineNumber: 'A', Material: 'A' }];
    expect(matchingPoLine({ ...items[0], ServiceLine: 'A' }, fetched)).toBe(1);
    expect(matchingPoLine(items[0], fetched)).toBeUndefined();
    expect(matchingPoLine({ ...items[0], ServiceLine: 'MISSING' }, fetched)).toBeUndefined();
  });
  it('requires explicit remapping for new PO-item numbers and updates actual reference keys', () => {
    const fetched = [{ ...lines[0], PoItem: '99' }];
    expect(replaceDmrPo(header, [items[0]], fetched, 'NEWPO').issues.length).toBeGreaterThan(0);
    const result = replaceDmrPo(header, [items[0]], fetched, 'NEWPO', { 0: 0 });
    expect(result.issues).toEqual([]);
    expect(result.itemPatches[0]).toMatchObject({ PoItem: '99', Material: 'M1', PoNumber: 'NEWPO' });
    expect(result.itemPatches[0]).not.toHaveProperty('ItemNo');
    expect(poWritableFields([field('po_item')], items[0], 'item').map(f => f.key)).toEqual(['PoItem']);
  });
  it('keeps missing mappings and invalid selections blocked without partial changes', () => {
    expect(replaceDmrPo(header, items, [lines[0]], 'NEWPO', { 0: 9 }).headerPatch).toEqual({});
    expect(replaceDmrPo(header, items, [lines[0]], 'NEWPO', { 0: 0 }).issues).toEqual([]);
  });
  it('replaces old PO drafts rather than retaining stale mapped values, preserving manual receipt edits', () => {
    expect(mergePoDraft({ Material: 'STALE', Unit: 'STALE', PoItem: '99', Quantity: 8, Remarks: 'Keep' }, { Material: 'LATEST' }, 'item')).toEqual({ Material: 'LATEST', Quantity: 8, Remarks: 'Keep' });
    expect(mergePoDraft({ Vendor: 'STALE', InvoiceNo: 'Edited' }, { PoNumber: 'LATEST' }, 'header')).toEqual({ PoNumber: 'LATEST', InvoiceNo: 'Edited' });
  });
});

it('updates an explicitly selected service reference only under configured writable keys', () => {
  const receipt = { ...items[0], ServiceLineNumber: 'OLD' };
  const result = replaceDmrPo(header, [receipt], [{ ...lines[1], ServiceLineNumber: 'NEW' }], 'NEWPO', {0:0});
  expect(result.issues).toEqual([]);
  expect(result.itemPatches[0].ServiceLineNumber).toBe('NEW');
  expect(unsupportedPoFields(result.itemPatches[0], [field('po_number'),field('material'),field('material_desc'),field('unit'),field('po_quantity'),field('open_quantity')], receipt, 'item')).toContain('ServiceLineNumber');
  expect(poWritableFields([field('ServiceLineNumber')], receipt, 'item').map(f=>f.key)).toEqual(['ServiceLineNumber']);
});
