import { useEffect, useId } from 'react';
import { scopeKey, type UserScope } from './userScope';
const states = new Map<string, { dirty: boolean; busy: boolean }>();
export function useWorkspaceEdits(dirty: boolean, busy: boolean) {
  const id = useId();
  useEffect(() => { states.set(id, { dirty, busy }); return () => { states.delete(id); }; }, [id, dirty, busy]);
}
export function workspaceHasEdits() { return [...states.values()].some(s => s.dirty); }
export function workspaceBusy() { return [...states.values()].some(s => s.busy); }

export type WorkspaceChangeKind = 'plant' | 'role';
export function preservesReceiptOnPlantChange(pathname: string, kind: WorkspaceChangeKind) {
  return (pathname === '/dmr/new' || pathname === '/ocr') && kind === 'plant';
}
/** Plant-only receipt changes retain local edits; identity/role changes still remount. */
export function workspacePageKey(pathname: string, scope: UserScope | null) {
  return (pathname === '/dmr/new' || pathname === '/ocr') && scope
    ? `${scope.userId}:${scope.role?.id ?? ''}:${scope.ready}`
    : scopeKey(scope);
}

export function focusWorkspacePlant() {
  const control = document.getElementById('workspace-plant-control');
  control?.scrollIntoView({ block: 'center', behavior: 'auto' });
  control?.focus();
}
