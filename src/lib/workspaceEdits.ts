import { useEffect, useId, useSyncExternalStore } from 'react';
const states = new Map<string, { dirty: boolean; busy: boolean }>();
export function useWorkspaceEdits(dirty: boolean, busy: boolean) {
  const id = useId();
  useEffect(() => { states.set(id, { dirty, busy }); return () => { states.delete(id); }; }, [id, dirty, busy]);
}
export function workspaceHasEdits() { return [...states.values()].some(s => s.dirty); }
export function workspaceBusy() { return [...states.values()].some(s => s.busy); }

const plantWarnings = new Map<string, string>();
const warningListeners = new Set<() => void>();
const warningSnapshot = () => [...plantWarnings.values()].at(-1) ?? '';
const notifyWarnings = () => warningListeners.forEach(listener => listener());
export function usePublishPlantWarning(message: string) {
  const id = useId();
  useEffect(() => {
    if (message) plantWarnings.set(id, message); else plantWarnings.delete(id);
    notifyWarnings();
    return () => { plantWarnings.delete(id); notifyWarnings(); };
  }, [id, message]);
}
export function useWorkspacePlantWarning() {
  return useSyncExternalStore(listener => { warningListeners.add(listener); return () => { warningListeners.delete(listener); }; }, warningSnapshot, () => '');
}
export function focusWorkspacePlant() {
  const control = document.getElementById('workspace-plant-control');
  control?.scrollIntoView({ block: 'center', behavior: 'auto' });
  control?.focus();
}
