import { useEffect, useRef, useState } from 'react';
import { Ban } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { InfoIcon } from './InfoIcon';
import { MessageInfo } from './MessageInfo';
import { useAuth } from '@/lib/auth';
import { useSapApis } from '@/lib/sapApisStore';
import type { Posting } from '@/lib/receiptPosting';
import { canCancelPostedGrn, cancellationAttemptKey, cancellationNeedsVerification, dispatchGrnCancellation, postedGrnCancelApi } from '@/lib/postedGrnCancellation';
import { executeSapPosting } from '@/lib/sapPostingTransport';
import { verifyGrnCancellation } from '@/lib/grnCancellation';
import { AlertDialog, AlertDialogContent, AlertDialogTitle, AlertDialogDescription, AlertDialogFooter } from '@/components/ui/alert-dialog';
import { grnResultDetails, sapResponseDetails } from '@/lib/grnPostResult';
import { recordReceiptEvent } from '@/lib/receiptHistory';
import { receiptDocumentSummary } from '@/lib/receiptWorklist';
import { notifyReceiptUpdate } from '@/lib/receiptUpdates';
import { toast } from 'sonner';
import { getPath } from '@/lib/getPath';

export function PostedGrnCancelButton({ job, disabled, onBusyChange, onChanged }: { job: Posting; disabled: boolean; onBusyChange: (busy: boolean) => void; onChanged: () => void }) {
  const { can } = useAuth();
  const apis = useSapApis();
  const [busy, setBusy] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const [result, setResult] = useState<{ summary: string; details: string; success: boolean } | null>(null);
  const lock = useRef(false);
  const current = useRef(job.gate_id);
  current.current = job.gate_id;
  const key = cancellationAttemptKey(job);
  useEffect(() => { setResult(null); setBusy(false); setConfirming(false); }, [key]);
  const eligible = canCancelPostedGrn(job, can('grn_create', 'create'));
  const documents = Array.isArray(job.documents) ? job.documents.filter((row): row is Record<string, string> => !!row && typeof row === 'object' && !Array.isArray(row)) : [];
  const hasOriginal = documents.length > 0 && documents.every(row => ['material_doc', 'material_doc_year'].every(key => { const value = String(getPath(row, key) ?? '').trim(); return value !== '' && !/^0+$/.test(value); }));
  function openConfirmation() {
    if (!eligible || disabled || lock.current) return;
    try {
      postedGrnCancelApi(apis, job.endpoint);
      if (!hasOriginal) throw new Error('Original SAP Material Document or year is missing. Review the posting before cancellation.');
      setResult(null); setConfirming(true);
    } catch (error) { setResult({ summary: 'GRN cancellation could not proceed.', details: error instanceof Error ? error.message : 'Review SAP settings.', success: false }); }
  }
  if (!eligible && !result) return null;
  async function cancel() {
    if (lock.current || disabled || !eligible || cancellationNeedsVerification(key)) return;
    lock.current = true; setBusy(true); onBusyChange(true); setResult(null);
    setConfirming(false);
    toast.dismiss(`grn-cancellation-${job.gate_id}`);
    try {
      const api = postedGrnCancelApi(apis, job.endpoint);
      if (!hasOriginal) throw new Error('Original SAP Material Document or year is missing. Review the posting before cancellation.');
      if (current.current !== job.gate_id) return;
      const response = await dispatchGrnCancellation(key, () => executeSapPosting(api, job.gate_id, {}));
      if (current.current !== job.gate_id) return;
      if (!response.ok) {
        setResult({ summary: cancellationNeedsVerification(key) ? 'Cancellation outcome requires SAP verification.' : 'SAP rejected GRN cancellation.', details: sapResponseDetails(response).map(d => `${d.label}: ${d.value}`).join('\n') || 'Check the outcome in SAP before another attempt.', success: false });
        return;
      }
      const returned = response.documents ?? [];
      const details = grnResultDetails(returned, job.gate_id, true).map(d => `${d.label}: ${d.value}`).join('\n');
      await recordReceiptEvent(job.gate_id, 'grn_cancelled', receiptDocumentSummary(returned));
      try {
        await verifyGrnCancellation(job.gate_id);
        if (current.current === job.gate_id) setResult({ summary: 'GRN cancelled in SAP.', details: `${details}\nCancellation verified. Reposting requires a new manual request or fresh approval round.`, success: true });
      } catch (error) {
        if (current.current === job.gate_id) setResult({ summary: 'SAP cancellation succeeded; reposting verification required.', details: `${details}\n${error instanceof Error ? error.message : 'Check SAP cancellation before reposting.'}`, success: false });
      }
      notifyReceiptUpdate(); if (current.current === job.gate_id) onChanged();
    } catch (error) { if (current.current === job.gate_id) setResult({ summary: 'GRN cancellation could not proceed.', details: error instanceof Error ? error.message : 'Review the outcome in SAP before retrying.', success: false }); }
    finally { lock.current = false; if (current.current === job.gate_id) { setBusy(false); onBusyChange(false); } }
  }
  return <div className="min-w-0 space-y-2">{eligible && <div className="flex items-center gap-1"><Button variant="destructiveOutline" size="sm" disabled={disabled || busy || cancellationNeedsVerification(key)} onClick={openConfirmation} aria-busy={busy}><Ban className="h-4 w-4" />{busy ? 'Cancelling GRN…' : 'Cancel GRN in SAP'}</Button><InfoIcon label="Cancel GRN in SAP"><p>After confirmation, this sends the existing Cancel Mat Doc Against DMR request to SAP to reverse the posted GRN.</p><p>This is a real SAP cancellation—not a status check. It does not post another GRN. SAP cancellation must be verified before reposting.</p></InfoIcon></div>}
    <AlertDialog open={confirming} onOpenChange={setConfirming}><AlertDialogContent><AlertDialogTitle>Cancel GRN in SAP?</AlertDialogTitle><AlertDialogDescription>Reverse this GRN in SAP. This does not post another GRN.</AlertDialogDescription><dl className="space-y-2 text-sm">{grnResultDetails(documents, job.gate_id).map((detail, i) => <div key={i} className="flex flex-wrap gap-2"><dt className="text-muted-foreground">{detail.label}</dt><dd className="break-all">{detail.value}</dd></div>)}</dl><AlertDialogFooter><Button variant="outline" disabled={busy} onClick={()=>setConfirming(false)}>Keep GRN</Button><Button variant="destructive" disabled={busy} onClick={()=>void cancel()}>Yes, cancel GRN</Button></AlertDialogFooter></AlertDialogContent></AlertDialog>
    {result && <MessageInfo summary={result.summary} destructive={!result.success}><p className="whitespace-pre-wrap">{result.details}</p></MessageInfo>}
    {!result && cancellationNeedsVerification(key) && <MessageInfo summary="Check cancellation in SAP before retrying."><p>A previous cancellation was sent in this session. Use Check cancellation in SAP or review the outcome in SAP; no automatic retry will be sent.</p></MessageInfo>}
  </div>;
}