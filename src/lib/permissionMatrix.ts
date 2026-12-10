import { screenDefinitions, screenModules, retiredScreenKeys } from './screenAccess';
import type { PermAction } from './auth';
import type { PermissionRow, ScreenRow } from './rbac';

export const permissionActions = ['view', 'create', 'edit', 'delete'] as const;
export type PermissionValues = Record<PermAction, boolean>;
export type PermissionMatrix = Record<string, PermissionValues>;
export interface PermissionGroup { key: string; name: string; screens: ScreenRow[] }
export function groupPermissionScreens(screens: ScreenRow[]): PermissionGroup[] {
  const seen = new Set<string>();
  const result: PermissionGroup[] = [];
  for (const module of screenModules) {
    const keys = screenDefinitions.filter(s => s.module === module.key).map(s => s.key);
    const entries: ScreenRow[] = [];
    for (const key of keys) {
      const screen = screens.find(s => s.key === key);
      if (screen && !seen.has(screen.id)) { entries.push(screen); seen.add(screen.id); }
    }
    if (entries.length) result.push({...module, screens:entries});
  }
  const other = screens.filter(s => !retiredScreenKeys.includes(s.key) && !seen.has(s.id) && !!seen.add(s.id));
  if (other.length) result.push({key:'other',name:'Other screens',screens:other});
  return result;
}
export function visiblePermissionActions(screen: ScreenRow): PermAction[] {
  const definition = screenDefinitions.find(s => s.key === screen.key);
  return definition ? ['view', ...definition.actions] : [...permissionActions];
}
export function permissionChecked(values: boolean[]): boolean | 'indeterminate' {
  return values.length > 0 && values.every(Boolean) ? true : values.some(Boolean) ? 'indeterminate' : false;
}
export function loadPermissionMatrix(screens: ScreenRow[], permissions: PermissionRow[], roleId: string): PermissionMatrix {
  return Object.fromEntries(screens.map(s => {
    const row = permissions.find(p => p.role_id === roleId && p.screen_id === s.id);
    return [s.id, {view: !!row?.can_view, create: !!row?.can_create, edit: !!row?.can_edit, delete: !!row?.can_delete, approve: !!row?.can_approve}];
  }));
}
export function setPermissionAction(matrix: PermissionMatrix, screens: ScreenRow[], action: PermAction, value: boolean): PermissionMatrix {
  const next = {...matrix};
  for (const s of screens) {
    if (!visiblePermissionActions(s).includes(action) || !next[s.id]) continue;
    const row = {...next[s.id], [action]: value};
    if (action === 'view' && !value) for (const a of visiblePermissionActions(s)) row[a] = false;
    if (action !== 'view' && value) row.view = true;
    next[s.id] = row;
  }
  return next;
}
export function setAllPermissions(matrix: PermissionMatrix, screens: ScreenRow[], value: boolean): PermissionMatrix {
  const next = {...matrix};
  for (const s of screens) {
    if (!next[s.id]) continue;
    const row = {...next[s.id]};
    for (const a of visiblePermissionActions(s)) row[a] = value;
    next[s.id] = row;
  }
  return next;
}
