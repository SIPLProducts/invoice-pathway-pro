import { useSyncExternalStore } from 'react';
import { getPath } from './getPath';
import type { SapApi } from './sapApisStore';

export interface ScopePlant { id: string; code: string; name: string }
export function workspacePlantLabel(plant: Pick<ScopePlant, 'code' | 'name'>): string {
  const code = plant.code.trim();
  const name = plant.name.trim();
  return !name || name === code ? code : `${code} · ${name}`;
}
export interface ScopeRole { id: string; name: string; is_master: boolean }
export interface ScopeAssignment { role_id: string; plant_id: string | null }
export interface UserScope { userId: string; plant: ScopePlant | null; role: ScopeRole | null; ready: boolean }
let current: UserScope | null = null;
const listeners = new Set<() => void>();
export const getUserScope = () => current;
export function setUserScope(scope: UserScope | null) { current = scope; listeners.forEach(fn => fn()); }
export function useUserScope() { return useSyncExternalStore(fn => { listeners.add(fn); return () => { listeners.delete(fn); }; }, getUserScope, getUserScope); }
export function rolesForPlant(roles: ScopeRole[], assignments: ScopeAssignment[], plantId: string | null) {
  return roles.filter(role => assignments.some(a => a.role_id === role.id && (a.plant_id === null || a.plant_id === plantId)));
}
const normalize = (value: string) => value.replace(/_/g, '').toLowerCase();
export function plantProperty(api?: SapApi | null): string | undefined {
  const fields = [...(api?.responseHeaderFields ?? []), ...(api?.requestHeaderFields ?? [])];
  const matches = fields.filter(field => ['plant', 'plantcode'].includes(normalize(field.key)) || normalize(field.label ?? '') === 'plant');
  const keys = [...new Set(matches.map(field => field.key))];
  return keys.length === 1 ? keys[0] : undefined;
}
export function scopePlantValue(row: Record<string, unknown>, path?: string): string {
  const configured = path ? getPath(row, path) : undefined;
  if (configured !== undefined && configured !== null) return String(configured).trim();
  const keys = Object.keys(row).filter(key => ['plant', 'plantcode'].includes(normalize(key)));
  return keys.length === 1 ? String(row[keys[0]] ?? '').trim() : '';
}
export function rowInScope(row: Record<string, unknown>, scope: UserScope | null, path?: string): boolean {
  if (!scope) return true; // Unmounted context, including isolated reader tests.
  if (!scope.ready || !scope.plant || !scope.role) return false;
  const direct = scopePlantValue(row, path);
  if (direct) {
    const children = Object.values(row).filter(Array.isArray).flat().filter((item): item is Record<string, unknown> => !!item && typeof item === 'object' && !Array.isArray(item));
    return direct === scope.plant.code && children.every(item => !scopePlantValue(item, path) || scopePlantValue(item, path) === scope.plant?.code);
  }
  const plantId = getPath(row, 'plant_id');
  if (plantId !== undefined) return plantId === scope.plant.id;
  // Expanded records may carry their plant on the items only. Mixed plants are excluded.
  const children = Object.values(row).filter(Array.isArray).flat().filter((item): item is Record<string, unknown> => !!item && typeof item === 'object' && !Array.isArray(item));
  const codes = children.map(item => scopePlantValue(item, path)).filter(Boolean);
  return codes.length > 0 && codes.every(code => code === scope.plant?.code);
}
export function scopeRows<T>(rows: T[], api?: SapApi | null, scope = getUserScope()): T[] {
  const path = plantProperty(api);
  return rows.filter(row => !!row && typeof row === 'object' && rowInScope(row as Record<string, unknown>, scope, path));
}
export function requireScopedPlant(row: Record<string, unknown>, path?: string) {
  const scope = getUserScope();
  if (scope && !rowInScope(row, scope, path)) throw new Error('This record does not belong to the selected plant.');
}
export function scopeKey(scope: UserScope | null) { return scope ? `${scope.userId}:${scope.plant?.id ?? ''}:${scope.role?.id ?? ''}:${scope.ready}` : ''; }
