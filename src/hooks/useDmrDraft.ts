import { useEffect, useState } from "react";
import { useAuth } from "@/lib/auth";
import { deleteDmrDraft, loadDmrDraft, saveDmrDraft, type DmrDraft } from "@/lib/dmrDraft";

export function useDmrDraft(enabled: boolean) {
  const { user } = useAuth();
  const userId = user?.id ?? "";
  const [state, setState] = useState<{ userId: string; draft: DmrDraft | null; error: string }>({ userId: "", draft: null, error: "" });
  const refresh = () => {
    if (!enabled || !userId) { setState({ userId, draft: null, error: "" }); return; }
    try { setState({ userId, draft: loadDmrDraft(localStorage, userId), error: "" }); }
    catch (error) { setState({ userId, draft: null, error: error instanceof Error ? error.message : "Browser draft storage is unavailable." }); }
  };
  useEffect(() => {
    refresh();
    window.addEventListener("storage", refresh);
    return () => window.removeEventListener("storage", refresh);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [userId, enabled]);
  return {
    available: enabled && Boolean(userId),
    draft: state.userId === userId && enabled ? state.draft : null,
    error: state.userId === userId && enabled ? state.error : "",
    save: (draft: DmrDraft) => { saveDmrDraft(localStorage, userId, draft); refresh(); },
    remove: (expectedId?: string) => { const removed = deleteDmrDraft(localStorage, userId, expectedId); refresh(); return removed; },
  };
}