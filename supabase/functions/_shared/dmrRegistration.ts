import { codeValue, fieldValue } from './dmrPlants.ts';

/** Register only explicit verified identifiers; never derive identifiers from row positions. */
export function verifiedDmrIds(rows: Record<string, unknown>[], rowKey: string): string[] {
  const ids = rows.map(row => codeValue(fieldValue(row, rowKey)));
  if (ids.some(id => !/^[A-Za-z0-9_-]{1,64}$/.test(id))) throw new Error('SAP returned a missing or invalid DMR number. No receipts were registered.');
  const unique = [...new Set(ids)].sort();
  if (unique.length > 10000) throw new Error('Too many receipts for one registration. No receipts were registered.');
  return unique;
}