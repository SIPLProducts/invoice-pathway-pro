import { getPath } from './getPath';
import type { PlantRow } from './rbac';
import type { SapApi } from './sapApisStore';

export function dmrPlantPath(api: Pick<SapApi, 'responseHeaderFields'>): string {
  const fields = (api.responseHeaderFields ?? []).filter(f => f.key.replace(/_/g, '').toLowerCase() === 'plant' || f.label.trim().toLowerCase() === 'plant');
  if (fields.length > 1) throw new Error('The DMR Plant field is ambiguous in SAP API Settings.');
  return fields[0]?.key || 'plant';
}
export function plantCode(value: unknown): string {
  return typeof value === 'string' || typeof value === 'number' ? String(value).trim() : '';
}
export function extractDmrPlants(rows: Record<string, unknown>[], path: string): string[] {
  return [...new Set(rows.map(row => plantCode(getPath(row, path))).filter(Boolean))].sort((a,b) => a.localeCompare(b));
}
export type DmrPlantOption = { value: string; id?: string; code: string; label: string; disabled: boolean; historical: boolean };
/** Later groups are fresher; preserve distinct IDs so duplicate codes remain ambiguous. */
export function mergeRegisteredPlants(...groups: PlantRow[][]): PlantRow[] {
  return [...new Map(groups.flat().map(p => [p.id, p])).values()];
}
/** Admin choices include registered plants before their first SAP receipt exists. */
export function adminPlantOptions(codes: string[], plants: PlantRow[], retainedIds: string[] = []): DmrPlantOption[] {
  const available = [...new Set([...codes, ...plants.filter(p => p.status === 'active' && !p.deleted_at).map(p => p.code.trim())])];
  return dmrPlantOptions(available, plants, retainedIds);
}
export function dmrPlantOptions(codes: string[], plants: PlantRow[], retainedIds: string[] = []): DmrPlantOption[] {
  const retained = new Set(retainedIds);
  const allCodes = [...new Set([...codes, ...plants.filter(p => retained.has(p.id)).map(p => p.code)])].sort((a,b) => a.localeCompare(b));
  return allCodes.map(code => {
    const matches = plants.filter(p => p.code.trim() === code);
    const p = matches.length === 1 ? matches[0] : undefined;
    const active = p?.status === 'active' && !p.deleted_at;
    const historical = !codes.includes(code);
    const label = p?.name && p.name !== code ? `${code} — ${p.name}` : code;
    return { code, id: p?.id, value: p?.id ?? `unregistered:${code}`, historical, disabled: !active || historical,
      label: `${label}${!p ? ' — Not registered' : !active ? ' — Inactive' : historical ? ' — Previously assigned' : ''}` };
  });
}
export function resolveDmrApprovalPlant(rows: Record<string, unknown>[], gate: string, rowKey: string, path: string, plants: PlantRow[], existingPlant?: string): PlantRow {
  const matching = rows.filter(row => plantCode(getPath(row, rowKey)) === gate);
  const codes = extractDmrPlants(matching, path);
  if (!matching.length || codes.length !== 1 || matching.some(row => !plantCode(getPath(row, path)))) throw new Error('The selected DMR must have one unambiguous SAP plant.');
  const matches = plants.filter(p => p.code.trim() === codes[0]);
  const plant = matches.length === 1 ? matches[0] : undefined;
  if (!plant) throw new Error(`Plant ${codes[0]} is not registered. Ask an administrator to refresh plants from DMR.`);
  if (plant.status !== 'active' || plant.deleted_at) throw new Error(`Plant ${codes[0]} is inactive; submission is unavailable.`);
  if (existingPlant && existingPlant !== plant.id) throw new Error('The DMR plant differs from its existing approval plant. Review the existing request before resubmitting.');
  return plant;
}