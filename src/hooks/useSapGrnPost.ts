import { useBrandLoading } from "@/hooks/useBrandLoading";
import { useRef, useState } from "react";
import type { SapApi } from "@/lib/sapApisStore";
import { executeSapPosting, prepareSapPosting, type GrnPostResult } from '@/lib/sapPostingTransport';
export type { GrnPostResult } from '@/lib/sapPostingTransport';

/** POSTs postGoodsReceipt for one Gate ID through the middleware OData route. */
export function useSapGrnPost(api: SapApi | null | undefined) {
  const [loading, setLoading] = useState(false);
  useBrandLoading(loading, /cancel/i.test(api?.endpoint ?? "") ? "Cancelling document in SAP…" : "Posting receipt in SAP…", 10);
  const lock = useRef(false);
  const post = async (gateId: string, body: Record<string, unknown>): Promise<GrnPostResult> => {
    if (lock.current) return { ok: false, error: 'Posting is already in progress.' };
    lock.current = true;
    setLoading(true);
    try { return await executeSapPosting(api, gateId, body); }
    finally { lock.current = false; setLoading(false); }
  };
  const prepare = async (gateId: string, body: Record<string, unknown>): Promise<GrnPostResult> => {
    if (!api || lock.current) return { ok: false, error: 'Posting API unavailable or already busy.' };
    lock.current = true; setLoading(true);
    try { await prepareSapPosting(api, gateId, body); return { ok: true, prepared: true }; }
    catch (e) { return { ok: false, error: (e as { message?: string }).message ?? String(e) }; }
    finally { lock.current = false; setLoading(false); }
  };
  return { post, prepare, loading };
}
