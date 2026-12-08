import { useEffect, useState } from 'react';
import { loadSapReceiptHistory } from '@/lib/receiptHistory';
import type { Tables } from '@/integrations/supabase/types';
import type { Posting } from '@/lib/receiptPosting';
import { receiptEventLabels, type ReceiptEvent } from '@/lib/receiptWorklist';
import { MessageInfo } from './MessageInfo';

function readableDetails(value: unknown, prefix = ''): string[] {
  if (value == null || value === '') return [];
  if (Array.isArray(value)) return value.flatMap((item, index) => readableDetails(item, `${prefix ? `${prefix} · ` : ''}${index + 1}`));
  if (typeof value === 'object') return Object.entries(value).flatMap(([key, item]) => readableDetails(item, `${prefix ? `${prefix} · ` : ''}${key.replace(/_/g, ' ')}`));
  return [`${prefix}: ${String(value)}`];
}

export function SapPostingHistory({ gateId, version, jobs }: { gateId: string; version: number; jobs: Posting[] }) {
  const [rows, setRows] = useState<Tables<'receipt_events'>[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  useEffect(() => {
    let cancelled = false;
    setLoading(true); setError(''); setRows([]);
    async function load() {
      try {
        const events = await loadSapReceiptHistory(gateId);
        if (!cancelled) setRows(events);
      } catch (e) { if (!cancelled) setError(e instanceof Error ? e.message : 'Saved SAP history could not be loaded.'); }
      finally { if (!cancelled) setLoading(false); }
    }
    void load();
    return () => { cancelled = true; };
  }, [gateId, version]);
  return <div className="space-y-3">
    {loading ? <p role="status" className="text-sm text-muted-foreground">Loading SAP history…</p> : error ? <MessageInfo summary="SAP history unavailable."><p>{error}</p><p>Use Refresh to retry. This does not change the SAP posting outcome.</p></MessageInfo> : !rows.length ? <p className="text-sm text-muted-foreground">No saved SAP posting or cancellation events. Earlier SAP activity may not have been recorded in this app.</p> : <ol className="space-y-3">{rows.map(row => <li key={row.id} className={`border-l-2 pl-3 ${row.event === 'grn_cancelled' ? 'border-destructive' : 'border-primary'}`}>
      <p className="text-sm font-medium">{row.event === 'grn_cancellation_verified' ? 'GRN cancellation verified in SAP' : receiptEventLabels[row.event as ReceiptEvent] ?? row.event}</p>
      <p className="break-all text-xs text-muted-foreground">{new Date(row.created_at).toLocaleString()} · User {row.user_id}</p>
      {readableDetails(row.summary).map((detail, index) => <p key={index} className="whitespace-pre-wrap break-words text-sm">{detail}</p>)}
    </li>)}</ol>}
    {jobs.filter(job => job.review_note).map(job => <div key={job.id} className="space-y-1 border-t pt-3">
      <p className="text-sm font-medium">{job.kind} — latest saved status note</p>
      <p className="text-xs text-muted-foreground">{new Date(job.updated_at).toLocaleString()}</p>
      <p className="whitespace-pre-wrap break-words text-sm">{job.review_note}</p>
    </div>)}
  </div>;
}