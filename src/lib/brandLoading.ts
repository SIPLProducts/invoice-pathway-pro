type Task = { message: string; priority: number };
const tasks = new Map<symbol, Task>();
const listeners = new Set<() => void>();
let pauses = 0;
let snapshot: string | null = null;

function publish() {
  const ordered = [...tasks.values()].sort((a, b) => b.priority - a.priority);
  const next = pauses ? null : ordered[0]?.message ?? null;
  if (snapshot === next) return;
  snapshot = next;
  listeners.forEach(listener => listener());
}

export const brandLoading = {
  subscribe(listener: () => void) { listeners.add(listener); return () => { listeners.delete(listener); }; },
  getSnapshot: () => snapshot,
  start(message: string, priority = 0) {
    const id = Symbol();
    tasks.set(id, { message, priority }); publish();
    return () => { tasks.delete(id); publish(); };
  },
  pause() {
    pauses += 1; publish();
    let resumed = false;
    return () => { if (resumed) return; resumed = true; pauses -= 1; publish(); };
  },
};

/** Result and confirmation dialogs must remain visible and clickable. */
export async function withBrandLoadingPaused<T>(show: () => PromiseLike<T>): Promise<T> {
  const resume = brandLoading.pause();
  try { return await show(); }
  finally { resume(); }
}