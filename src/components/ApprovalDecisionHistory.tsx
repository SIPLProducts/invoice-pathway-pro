import { useEffect, useState } from 'react';
import { Button } from '@/components/ui/button';
import { loadDecisionHistory, historyComments, personLabel, type DecisionHistoryEntry } from '@/lib/approvalPeople';
import { useReceiptUpdates } from '@/lib/receiptUpdates';

export function ApprovalDecisionHistory({ gateId, commentsOnly = false, refreshVersion = 0 }: { gateId: string; commentsOnly?: boolean; refreshVersion?: number }) {
  const [rows, setRows] = useState<DecisionHistoryEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [version, setVersion] = useState(0);
  useReceiptUpdates(() => setVersion(x => x + 1));
  useEffect(() => {
    let cancelled = false;
    setLoading(true); setError(''); setRows([]);
    loadDecisionHistory(gateId).then(data => { if (!cancelled) setRows(data); }).catch(() => { if (!cancelled) setError('Approval history unavailable'); }).finally(() => { if (!cancelled) setLoading(false); });
    return () => { cancelled = true; };
  }, [gateId, version, refreshVersion]);
  const shown = commentsOnly ? historyComments(rows) : rows;
  if (loading) return <p role="status">Loading {commentsOnly ? 'comments' : 'history'}…</p>;
  if (error) return <div className="flex flex-wrap items-center gap-2"><p role="alert" className="text-sm text-destructive">{error}</p><Button variant="outline" onClick={() => setVersion(x => x + 1)}>Retry</Button></div>;
  if (!shown.length) return <p className="text-sm text-muted-foreground">{commentsOnly ? 'No comments yet.' : 'No decisions recorded.'}</p>;
  return <ol aria-label={commentsOnly ? 'Approval comments' : 'Decision history entries'} className="space-y-4">{shown.map(e => <li key={e.id} className={`border-l-2 pl-3 ${e.action === 'reject' ? 'border-destructive' : 'border-primary'}`}><p className="font-medium capitalize">{e.action} · Level {e.level} · Round {e.round}</p><p className="break-words text-sm">{personLabel(e)}</p><p className="text-xs text-muted-foreground">{new Date(e.created_at).toLocaleString()}</p>{e.comment && <p className="mt-1 whitespace-pre-wrap break-words text-sm">{e.comment}</p>}</li>)}</ol>;
}