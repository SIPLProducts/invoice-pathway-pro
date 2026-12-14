import { useEffect, useState } from "react";
import { useAuth } from "@/lib/auth";
import { deleteDmrDraft, loadDmrDraft, saveDmrDraft, type DmrDraft } from "@/lib/dmrDraft";
import type { ReceiptType } from "@/lib/receiptEntry";

export function useDmrDraft(enabled: boolean, receiptType: ReceiptType = "DMR") {
  const { user } = useAuth();
  const userId = user?.id ?? "";
  const [state, setState] = useState<{ userId: string; receiptType: ReceiptType; draft: DmrDraft | null; error: string }>({ userId: "", receiptType, draft: null, error: "" });
  const refresh = () => {
    if (!enabled || !userId) { setState({ userId, receiptType, draft: null, error: "" }); return; }
    try { setState({ userId, receiptType, draft: loadDmrDraft(localStorage, userId, receiptType), error: "" }); }
    catch (error) { setState({ userId, receiptType, draft: null, error: error instanceof Error ? error.message : "Browser draft storage is unavailable." }); }
  };
  useEffect(() => {
    refresh();
    window.addEventListener("storage", refresh);
    return () => window.removeEventListener("storage", refresh);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [userId, enabled, receiptType]);
  const current = state.userId === userId && state.receiptType === receiptType && enabled;
  return {
    available: enabled && Boolean(userId),
    draft: current ? state.draft : null,
    error: current ? state.error : "",
    save: (draft: DmrDraft) => { saveDmrDraft(localStorage, userId, draft, receiptType); refresh(); },
    remove: (expectedId?: string) => { const removed = deleteDmrDraft(localStorage, userId, expectedId, receiptType); refresh(); return removed; },
  };
}