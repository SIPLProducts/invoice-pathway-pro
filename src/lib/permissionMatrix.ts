import type { PermAction } from './auth';
import type { PermissionRow, ScreenRow } from './rbac';

export const permissionActions = ['view', 'create', 'edit', 'delete'] as const;
export type PermissionValues = Record<PermAction, boolean>;
export type PermissionMatrix = Record<string, PermissionValues>;
export interface PermissionGroup { key: string; name: string; screens: ScreenRow[] }
const groups = [
  ['dashboard', 'Dashboard', ['dashboard']],
  ['dmr', 'DMR', ['gate_entries', 'dmr']],
  ['grn', 'GRN / Service Entry Sheet', ['grn']],
  ['approvals', 'Approvals', ['approvals']],
  ['documents', 'Documents', ['documents']],
  ['reports', 'Reports', ['reports']],
  ['tracker', 'SAP Tracker', ['sap_tracker']],
  ['admin', 'Admin Module', ['sap_module', 'user_management', 'role_management', 'llm_settings']],
] as const;
export const permissionPages: Record<string, string[]> = {
  dmr: ['All DMR', 'Create DMR', 'Change DMR', 'Display DMR'],
  grn: ['Create GRN', 'All Mat Doc', 'All Po List', 'GRN', 'Create SES'],
  sap_module: ['API Settings', 'Sync Monitor'],
};
export function groupPermissionScreens(screens: ScreenRow[]): PermissionGroup[] {
  const seen = new Set<string>();
  const result: PermissionGroup[] = [];
  for (const [key, name, keys] of groups) {
    const entries: ScreenRow[] = [];
    for (const screenKey of keys) for (const s of screens) {
      if (s.key === screenKey && !seen.has(s.id)) { entries.push(s); seen.add(s.id); }
    }
    if (entries.length) result.push({ key, name, screens: entries });
  }
  const other = screens.filter(s => !seen.has(s.id) && !!seen.add(s.id));
  if (other.length) result.push({ key: 'other', name: 'Other screens', screens: other });
  return result;
}
export function visiblePermissionActions(screen: ScreenRow): PermAction[] {
  return screen.key === 'approvals' ? [...permissionActions, 'approve'] : [...permissionActions];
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
