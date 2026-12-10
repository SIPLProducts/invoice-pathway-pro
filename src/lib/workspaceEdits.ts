import { useEffect, useId } from 'react';
const states = new Map<string, { dirty: boolean; busy: boolean }>();
export function useWorkspaceEdits(dirty: boolean, busy: boolean) {
  const id = useId();
  useEffect(() => { states.set(id, { dirty, busy }); return () => { states.delete(id); }; }, [id, dirty, busy]);
}
export function workspaceHasEdits() { return [...states.values()].some(s => s.dirty); }
export function workspaceBusy() { return [...states.values()].some(s => s.busy); }
