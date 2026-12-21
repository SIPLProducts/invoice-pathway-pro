import type { SapApi } from './sapApisStore';
import { parseEndpoint } from './sapTarget';
import { buildItemsBatchBody } from './itemsBatch';
import { isValidQuantity } from './quantity';
import { resolveKey } from './getPath';

/** Explicit targets only: combined updates must never infer a different SAP entity. */
export function dmrCombinedTarget(header?: SapApi | null, batch?: SapApi | null) {
  const h = parseEndpoint(header?.endpoint);
  const b = parseEndpoint(batch?.endpoint);
  const item = b && batch?.batchItemEndpoint ? parseEndpoint(`${b.servicePath}/${batch.batchItemEndpoint.replace(/^\//, '')}`) : null;
  if (!h?.entity || !b || !item?.entity || h.servicePath !== b.servicePath || item.servicePath !== b.servicePath ||
    !/\/(?:\$batch)$/.test(batch?.endpoint?.split('?')[0] ?? '') ||
    (header?.updateMethod ?? header?.method) !== 'PATCH' || (batch?.updateMethod ?? batch?.method) !== 'POST' ||
    item.keys?.length !== 2 || (h.keys?.length !== 1 && !h.positional)) {
    return { error: 'Configure header PATCH and item batch POST on the same SAP service, with explicit header and item keys.', headers: {} };
  }
  if ((header?.baseUrl ?? '').replace(/\/$/, '') !== (batch?.baseUrl ?? '').replace(/\/$/, '')) {
    return { error: 'Header and line-item updates must use the same SAP host.', headers: {} };
  }
  return { error: null, headers: {
    'x-sap-service-path': h.servicePath,
    'x-sap-header-entity': h.entity,
    'x-sap-header-keys': h.positional ? '' : h.keys!.join(','),
    'x-sap-item-entity': item.entity,
    'x-sap-item-keys': item.keys.join(','),
  } };
}

export function buildDmrCombinedBody(gateId: string, header: Record<string, unknown>, rows: Record<string, unknown>[], changes: Record<number, Record<string, unknown>>) {
  // Quantity changes pair with the final staged unit, not the pre-lookup unit.
  const staged = rows.map((row, index) => ({ ...row, ...changes[index] }));
  const body = buildItemsBatchBody(gateId, staged, changes);
  if (new Set(body.items.map(item => item.item_no)).size !== body.items.length) throw new Error('Changed items have duplicate SAP item IDs.');
  for (const item of body.items) {
    const key = resolveKey(item, 'quantity');
    if (key in item && (!isValidQuantity(String(item[key])))) {
      throw new Error('Enter a valid quantity of 0 or more before saving.');
    }
  }
  if (body.items.length !== Object.values(changes).filter(patch => Object.keys(patch).length).length) {
    throw new Error('A changed receipt item is missing its SAP item ID.');
  }
  if (!gateId) throw new Error('DR ID is missing.');
  return { ...body, header };
}