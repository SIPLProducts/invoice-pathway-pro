import type { FieldDef } from './sapApisStore';
import { normalizeForCompare } from './changedPayload';

type Row = Record<string, unknown>;
const norm = (key: string) => key.replace(/[\s_\-./]+/g, '').toLowerCase();
const aliases: Record<string, string[]> = {
  ponumber: ['PurchaseOrder'], poitem: ['PurchaseOrderItem'], serviceline: ['ServiceLineNumber', 'ServiceItem', 'ServiceItemNumber'],
  vendor: ['VendorCode'], vendorname: [], gst: ['GstNumber', 'Gstin', 'VendorGst', 'VendorGstin', 'VendorGstNo'],
  plant: ['PlantCode', 'ProfitCenterPlant'], material: ['MaterialCode', 'MaterialsCode'],
  materialdesc: ['MaterialDescription', 'MaterialsDescription'], unit: ['Uom'],
  poquantity: ['PoQty'], openquantity: ['OpenQty'], companycode: ['CompanyCode'],
  podate: ['PurchaseOrderDate'], storagelocation: [], currency: [], unitrate: [], taxcode: [], hsncode: [], wbselement: [],
};
const headerNames = ['ponumber', 'vendor', 'vendorname', 'gst', 'plant'];
const itemNames = ['serviceline', 'poitem', 'ponumber', 'plant', 'material', 'materialdesc', 'unit', 'poquantity', 'openquantity', 'companycode', 'podate', 'storagelocation', 'currency', 'unitrate', 'taxcode', 'hsncode', 'wbselement'];
export function poFieldName(key: string): string {
  const n = norm(key);
  return Object.keys(aliases).find(name => name === n || aliases[name].some(alias => norm(alias) === n)) ?? n;
}
function keyOf(row: Row, name: string): string | undefined {
  if (Object.prototype.hasOwnProperty.call(row, name)) return name;
  const exact = Object.keys(row).filter(key => norm(key) === norm(name));
  if (exact.length) return exact.length === 1 ? exact[0] : undefined;
  const matches = Object.keys(row).filter(key => poFieldName(key) === poFieldName(name));
  return matches.length === 1 ? matches[0] : undefined;
}
function valueOf(row: Row, name: string): unknown { const key = keyOf(row, name); return key ? row[key] : undefined; }
const present = (value: unknown) => value !== undefined && value !== null && String(value).trim() !== '' && typeof value !== 'object';
const itemId = (row: Row) => String(valueOf(row, 'poitem') ?? '').trim().replace(/^0+(?=.)/, '');
export function poChanged(original: unknown, next: unknown): boolean {
  const type = typeof original === 'number' ? 'number' : 'string';
  return normalizeForCompare(String(original ?? ''), type) !== normalizeForCompare(String(next ?? ''), type);
}
function patchRow(original: Row, source: Row, names: string[]): Row {
  const patch: Row = {};
  for (const key of Object.keys(original)) {
    const name = poFieldName(key);
    if (!names.includes(name) || keyOf(original, name) !== key) continue;
    const value = valueOf(source, name);
    if (present(value) && poChanged(original[key], value)) {
      if (typeof original[key] === 'number') {
        const numeric = Number(value);
        if (Number.isFinite(numeric)) patch[key] = numeric;
      } else patch[key] = value;
    }
  }
  return patch;
}
export function mergePoDraft(current: Row, replacement: Row, kind: 'header' | 'item'): Row {
  const names = kind === 'header' ? headerNames : itemNames;
  return { ...Object.fromEntries(Object.entries(current).filter(([key]) => !names.includes(poFieldName(key)))), ...replacement };
}
export function matchingPoLine(item: Row, lines: Row[]): number | undefined {
  const matches = lines.map((line, index) => ({ line, index })).filter(({ line }) => itemId(item) && itemId(line) === itemId(item));
  const service = valueOf(item, 'serviceline');
  const specific = present(service) ? matches.filter(({ line }) => String(valueOf(line, 'serviceline') ?? '').trim() === String(service).trim()) : matches;
  // Never substitute a different returned service line, even under the same PO item.
  const candidates = present(service) && matches.some(({ line }) => present(valueOf(line, 'serviceline'))) ? specific : matches;
  return candidates.length === 1 ? candidates[0].index : undefined;
}
export function replaceDmrPo(header: Row, items: Row[], lines: Row[], poNumber: string, mapping: Record<number, number> = {}) {
  const issues: string[] = [];
  const shared: Row = { ponumber: poNumber.trim() };
  for (const name of headerNames.filter(name => name !== 'ponumber')) {
    const values = lines.map(line => valueOf(line, name));
    const unique = [...new Set(values.filter(present).map(String))];
    if (unique.length === 1 && values.every(present)) shared[name] = values[0];
    else if (unique.length > 1) issues.push(`PO has inconsistent ${name} values.`);
  }
  const headerPatch = patchRow(header, shared, headerNames);
  const itemPatches: Record<number, Row> = {};
  const usedReceiptIds = new Set<string>();
  items.forEach((item, index) => {
    const id = itemId(item);
    const receiptKey = keyOf(item, 'ItemNo');
    const receiptId = receiptKey ? String(item[receiptKey] ?? '').trim() : '';
    const selected = Object.prototype.hasOwnProperty.call(mapping, index) ? mapping[index] : matchingPoLine(item, lines);
    const line = selected !== undefined && Number.isInteger(selected) ? lines[selected] : undefined;
    if (!line || (receiptId && usedReceiptIds.has(receiptId))) {
      issues.push(`Receipt item ${index + 1} has no unique matching PO item.`);
      return;
    }
    if (receiptId) usedReceiptIds.add(receiptId);
    const returnedPo = valueOf(line, 'ponumber');
    if (present(returnedPo) && String(returnedPo).trim() !== poNumber.trim()) {
      issues.push(`PO item ${id} belongs to a different PO.`);
      return;
    }
    itemPatches[index] = patchRow(item, { ...line, [keyOf(line, 'ponumber') ?? 'ponumber']: poNumber.trim() }, Object.prototype.hasOwnProperty.call(mapping, index) ? itemNames : itemNames.filter(name => name !== 'poitem' && name !== 'serviceline'));
  });
  if (!lines.length) issues.push('PO Number not found.');
  // Never apply a partly matched receipt.
  return { headerPatch: issues.length ? {} : headerPatch, itemPatches: issues.length ? {} : itemPatches, issues };
}
/** Only explicit configured write fields can authorize fetched reference changes. */
export function poWritableFields(fields: FieldDef[], row: Row, kind: 'header' | 'item'): FieldDef[] {
  const names = kind === 'header' ? headerNames : itemNames;
  return Object.keys(row).flatMap(key => {
    if (!names.includes(poFieldName(key)) || keyOf(row, poFieldName(key)) !== key) return [];
    const matches = fields.filter(field => field.sendToSap !== false && (kind !== 'header' || field.showInForm !== false) && poFieldName(field.key) === poFieldName(key));
    return matches.length === 1 ? [{ ...matches[0], key, type: typeof row[key] === 'number' ? 'number' as const : matches[0].type }] : [];
  });
}
export function unsupportedPoFields(patch: Row, fields: FieldDef[], row: Row, kind: 'header' | 'item'): string[] {
  const allowed = new Set(poWritableFields(fields, row, kind).map(field => field.key));
  return Object.keys(patch).filter(key => !allowed.has(key));
}

/** Only unconfigured Open Qty is preview-only; other unsupported changes still block. */
export function splitPoItemRefresh(patch: Row, fields: FieldDef[], row: Row) {
  const writable = new Set(poWritableFields(fields, row, 'item').map(field => field.key));
  const write: Row = {};
  const preview: Row = {};
  for (const [key, value] of Object.entries(patch)) {
    const matches = fields.filter(field => field.sendToSap !== false && poFieldName(field.key) === poFieldName(key));
    if (poFieldName(key) === 'openquantity' && !writable.has(key) && matches.length === 0 && Object.keys(row).filter(candidate => poFieldName(candidate) === 'openquantity').length === 1) preview[key] = value;
    else write[key] = value;
  }
  return { write, preview };
}
