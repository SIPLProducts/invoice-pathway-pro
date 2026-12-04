import { useEffect, useState } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { receiptEventLabels, type ReceiptEvent } from '@/lib/receiptWorklist';
import type { Tables } from '@/integrations/supabase/types';
export function ReceiptHistoryPanel({ gateId, status, onClose }: { gateId: string; status: string; onClose: () => void }) {
  const [rows, setRows] = useState<Tables<'receipt_events'>[]>([]);
  const [error, setError] = useState(false);
  const [loading, setLoading] = useState(true);
  const [version, setVersion] = useState(0);
  useEffect(() => {
    let cancelled = false;
    setLoading(true); setError(false);
    async function load() {
      const events: Tables<'receipt_events'>[] = [];
      for (let start = 0; ; start += 1000) {
        const { data, error } = await supabase.from('receipt_events').select('*').eq('gate_id', gateId).order('created_at', { ascending: false }).order('id').range(start, start + 999);
        if (cancelled) return;
        if (error) { setError(true); setLoading(false); return; }
        events.push(...(data ?? []));
        if (!data || data.length < 1000) break;
      }
      if (!cancelled) { setRows(events); setLoading(false); }
    }
    void load();
    return () => { cancelled = true; };
  }, [gateId, version]);
  return <Dialog open onOpenChange={open => !open && onClose()}><DialogContent className="max-h-[85dvh] max-w-2xl overflow-auto">
    <DialogHeader><DialogTitle>Receipt history — {gateId}</DialogTitle><DialogDescription>SAP status: {status || 'Unknown'}</DialogDescription></DialogHeader>
    {loading ? <p role="status">Loading history…</p> : error ? <div role="alert">History could not be loaded. <Button variant="outline" onClick={() => setVersion(v => v + 1)}>Retry</Button></div> : !rows.length ? <p className="text-sm text-muted-foreground">No app history recorded before this update.</p> : <ol className="space-y-4">{rows.map(row => <li key={row.id} className="border-l-2 border-primary pl-3">
      <p className="font-semibold">{receiptEventLabels[row.event as ReceiptEvent] ?? row.event}</p>
      <p className="break-all text-xs text-muted-foreground">{new Date(row.created_at).toLocaleString()} · User {row.user_id}</p>
      <pre className="mt-1 whitespace-pre-wrap break-words text-xs">{JSON.stringify(row.summary, null, 2)}</pre>
    </li>)}</ol>}
  </DialogContent></Dialog>;
}
