import { getPath, resolveKey } from "@/lib/getPath";

export interface ItemChange {
  item_no: string;
  [field: string]: unknown;
}

/**
 * Body for the middleware's POST /api/gate/batch: one entry per changed line,
 * carrying changed fields plus the existing Unit when Quantity changes.
 * Unchanged lines are left out.
 */
export function buildItemsBatchBody(
  gateId: string,
  rows: Record<string, unknown>[],
  changesByIdx: Record<number, Record<string, unknown>>,
): { gateId: string; items: ItemChange[] } {
  const items: ItemChange[] = [];
  rows.forEach((row, idx) => {
    const patch = changesByIdx[idx];
    if (!patch || Object.keys(patch).length === 0) return;
    const itemNo = String(getPath(row, "item_no") ?? "").trim();
    if (!itemNo) return;
    const item: ItemChange = { item_no: itemNo, ...patch };
    if (getPath(patch, "quantity") !== undefined) {
      const unit = getPath(row, "unit");
      if (unit !== undefined) item[resolveKey(row, "unit")] = unit;
    }
    items.push(item);
  });
  return { gateId, items };
}
