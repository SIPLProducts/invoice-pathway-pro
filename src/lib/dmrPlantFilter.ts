import { getPath } from './getPath';
import { plantCode } from './dmrPlants';
export function matchesDmrPlant(row: Record<string, unknown>, path: string, selected: string): boolean {
  return selected === 'All' || plantCode(getPath(row, path)) === selected;
}
export function statusColumnPath(columns: { path: string }[]): string | undefined {
  return columns.find(column => column.path.replace(/_/g, '').toLowerCase() === 'gatestatus')?.path;
}
