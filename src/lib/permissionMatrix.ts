import { screenDefinitions, screenModules, retiredScreenKeys } from './screenAccess';
import type { PermAction } from './auth';
import type { PermissionRow, ScreenRow } from './rbac';

export const permissionActions = ['view', 'create', 'edit', 'delete'] as const;
export type PermissionValues = Record<PermAction, boolean>;
export type PermissionMatrix = Record<string, PermissionValues>;
export interface PermissionScreenEntry { key: string; name: string; screen?: ScreenRow; actions: PermAction[] }
export interface PermissionGroup { key: string; name: string; screens: ScreenRow[]; entries: PermissionScreenEntry[] }
const menuScreenKeys: Record<string, string[]> = {
  dmr: ['gate_entries', 'dmr_create', 'dmr_change', 'dmr_all'],
  grn: ['grn_create', 'grn_material_documents', 'grn_po_list', 'grn_list'],
};
export function groupPermissionScreens(screens: ScreenRow[]): PermissionGroup[] {
  const seen = new Set<string>();
  const result: PermissionGroup[] = [];
  for (const module of screenModules) {
    const keys = menuScreenKeys[module.key] ?? screenDefinitions.filter(s => s.module === module.key).map(s => s.key);
    const entries: PermissionScreenEntry[] = [];
    const registered: ScreenRow[] = [];
    for (const key of keys) {
      const definition = screenDefinitions.find(s => s.key === key);
      const screen = screens.find(s => s.key === key);
      if (screen && !seen.has(screen.id)) {
        entries.push({key, name: definition?.name ?? screen.name, screen, actions: visiblePermissionActions(screen)});
        registered.push(screen);
        seen.add(screen.id);
      } else if (!screen && menuScreenKeys[module.key] && definition) {
        entries.push({key, name: definition.name, actions: ['view', ...definition.actions]});
      }
    }
    if (entries.length) result.push({...module, name: menuScreenKeys[module.key] ? `${module.name} Module` : module.name, screens: registered, entries});
  }
  // Display DMR is a record-detail permission, not a separate menu screen.
  const other = screens.filter(s => s.key !== 'dmr_display' && !retiredScreenKeys.includes(s.key) && !seen.has(s.id) && !!seen.add(s.id));
  if (other.length) result.push({key:'other',name:'Other screens',screens:other, entries:other.map(screen => ({key:screen.key,name:screen.name,screen,actions:visiblePermissionActions(screen)}))});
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
export function normalizeScreenAccess(matrix: PermissionMatrix, screens: ScreenRow[]): PermissionMatrix {
  const displayedScreens = groupPermissionScreens(screens).flatMap(group => group.screens);
  return displayedScreens.reduce((next, screen) => setAllPermissions(next, [screen], !!matrix[screen.id]?.view), matrix);
}
