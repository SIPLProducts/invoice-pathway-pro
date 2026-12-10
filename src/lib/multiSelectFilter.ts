import { receiptMatches } from './receiptWorklist';
import { matchesDmrPlant } from './dmrPlantFilter';

export function matchesSelection(selected: readonly string[], values: readonly string[]): boolean {
  return selected.length === 0 || values.some(value => selected.includes(value));
}
export function toggleSelection(selected: readonly string[], value: string): string[] {
  return selected.includes(value) ? selected.filter(item => item !== value) : [...selected, value];
}
export function matchesDmrSelections(row: Record<string, unknown>, types: string[], statuses: string[], plants: string[], plantPath: string): boolean {
  return (types.length === 0 || types.some(type => receiptMatches(row, type, 'All'))) &&
    (statuses.length === 0 || statuses.some(status => receiptMatches(row, 'All', status))) &&
    (plants.length === 0 || plants.some(plant => matchesDmrPlant(row, plantPath, plant)));
}