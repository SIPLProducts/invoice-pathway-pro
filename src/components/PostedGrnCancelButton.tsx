import { useBrandLoading } from "@/hooks/useBrandLoading";
import { useEffect, useRef, useState } from 'react';
import { Ban } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { InfoIcon } from './InfoIcon';
import { MessageInfo } from './MessageInfo';
import { useUserScope, scopeKey } from '@/lib/userScope';
import { cancelReceiptGrn, receiptGrnCancellationAccess } from '@/lib/receiptGrnCancellation';
import { useSapApis } from '@/lib/sapApisStore';
import type { Posting } from '@/lib/receiptPosting';
import { cancellationAttemptKey, postedGrnCancelApi } from '@/lib/postedGrnCancellation';
import { AlertDialog, AlertDialogContent, AlertDialogTitle, AlertDialogDescription, AlertDialogFooter } from '@/components/ui/alert-dialog';
import { grnResultDetails } from '@/lib/grnPostResult';
import { getPath } from '@/lib/getPath';
import { verifyGrnCancellation } from '@/lib/grnCancellation';

export function PostedGrnCancelButton({ job, approvalRound = null, refreshVersion = 0, disabled, onBusyChange, onChanged }: { job: Posting; approvalRound?: number | null; refreshVersion?: number; disabled: boolean; onBusyChange: (busy: boolean) => void; onChanged: () => void }) {
  const workspace = useUserScope();
  const workspaceKey = scopeKey(workspace);
  const [access, setAccess] = useState({ allowed: false, reason: 'Checking cancellation access…' });
  const apis = useSapApis();
  const [busy, setBusy] = useState(false);
  useBrandLoading(busy, "Cancelling GRN in SAP…", 20);
  const [confirming, setConfirming] = useState(false);
  const [result, setResult] = useState<{ summary: string; details: string; success: boolean } | null>(null);
  const [verificationRequired, setVerificationRequired] = useState(false);
  const lock = useRef(false);
  const current = useRef(job.gate_id);
  current.current = job.gate_id;
  const key = cancellationAttemptKey(job);
  useEffect(() => { setResult(null); setBusy(false); setConfirming(false); setVerificationRequired(false); }, [key, workspaceKey]);
  useEffect(() => {
    let stale = false;
    setConfirming(false);
    if (job.kind !== 'GRN' || job.state !== 'Posted') return;
    setAccess({ allowed: false, reason: 'Checking cancellation access…' });
    void receiptGrnCancellationAccess(job.gate_id).then(value => { if (!stale) setAccess(value); }).catch(error => { if (!stale) setAccess({ allowed: false, reason: error instanceof Error ? error.message : 'Cancellation access unavailable.' }); });
    return () => { stale = true; };
  }, [job.gate_id, job.updated_at, workspaceKey, approvalRound, refreshVersion, job.kind, job.state]);
  const needsVerification = verificationRequired || access.reason === 'Check cancellation in SAP before another attempt.';
  const eligible = job.kind === 'GRN' && job.state === 'Posted' && (access.allowed || needsVerification);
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
  if (job.kind !== 'GRN' || job.state !== 'Posted') return null;
  async function cancel() {
    if (lock.current || disabled || !eligible) return;
    lock.current = true; setBusy(true); onBusyChange(true); setResult(null);
    setConfirming(false);
    try {
      if (needsVerification) {
        await verifyGrnCancellation(job.gate_id);
        if (current.current !== job.gate_id) return;
        setResult({ summary: 'GRN cancelled in SAP.', details: 'The earlier cancellation is verified. No additional cancellation request was sent.', success: true });
        setAccess({ allowed: false, reason: 'Cancellation verified.' });
        setVerificationRequired(false);
        onChanged();
        return;
      }
      postedGrnCancelApi(apis, job.endpoint);
      if (!hasOriginal) throw new Error('Original SAP Material Document or year is missing. Review the posting before cancellation.');
      if (current.current !== job.gate_id) return;
      const response = await cancelReceiptGrn(job, approvalRound);
      if (current.current !== job.gate_id) return;
      setResult({ summary: response.verified ? 'GRN cancelled in SAP.' : response.ok ? 'SAP cancellation succeeded; verification required.' : 'GRN cancellation could not proceed.', details: response.verified ? 'Cancellation verified. Reposting requires a new manual request or fresh approval round.' : response.warning || response.error, success: response.verified });
      if (!response.verified) {
        const nextAccess = await receiptGrnCancellationAccess(job.gate_id);
        if (current.current !== job.gate_id) return;
        setAccess(nextAccess);
        setVerificationRequired(response.ok || nextAccess.reason === 'Check cancellation in SAP before another attempt.');
      }
      onChanged();
    } catch (error) { if (current.current === job.gate_id) setResult({ summary: 'GRN cancellation could not proceed.', details: error instanceof Error ? error.message : 'Review the outcome in SAP before retrying.', success: false }); }
    finally { lock.current = false; if (current.current === job.gate_id) { setBusy(false); onBusyChange(false); } }
  }
  return <div className="min-w-0 space-y-2"><dl className="text-sm">{grnResultDetails(documents, job.gate_id).map((detail, i) => <div key={i} className="flex flex-wrap gap-x-2"><dt className="text-muted-foreground">{detail.label}</dt><dd className="break-all">{detail.value}</dd></div>)}</dl><div className="flex items-center gap-1"><Button variant="destructiveOutline" size="sm" disabled={disabled || busy || !eligible || !hasOriginal} onClick={openConfirmation} aria-busy={busy}><Ban className="h-4 w-4" />{busy ? 'Cancelling GRN…' : 'Cancel GRN'}</Button><InfoIcon label="Cancel GRN"><p>After confirmation, this sends the existing Cancel Mat Doc Against DMR request to SAP to reverse the posted GRN.</p><p>An earlier unconfirmed cancellation is verified first without repeating the SAP write. Reposting remains blocked until cancellation is verified.</p></InfoIcon></div>
    <AlertDialog open={confirming} onOpenChange={setConfirming}><AlertDialogContent><AlertDialogTitle>Cancel GRN?</AlertDialogTitle><AlertDialogDescription>{needsVerification ? 'An earlier cancellation is unconfirmed. Confirm to verify its outcome without sending another cancellation.' : 'Reverse this GRN in SAP. This does not post another GRN.'}</AlertDialogDescription><dl className="space-y-2 text-sm">{grnResultDetails(documents, job.gate_id).map((detail, i) => <div key={i} className="flex flex-wrap gap-2"><dt className="text-muted-foreground">{detail.label}</dt><dd className="break-all">{detail.value}</dd></div>)}</dl><AlertDialogFooter><Button variant="outline" disabled={busy} onClick={()=>setConfirming(false)}>Keep GRN</Button><Button variant="destructive" disabled={busy} onClick={()=>void cancel()}>Yes, cancel GRN</Button></AlertDialogFooter></AlertDialogContent></AlertDialog>
    {result && <MessageInfo summary={result.summary} destructive={!result.success}><p className="whitespace-pre-wrap">{result.details}</p></MessageInfo>}
    {!access.allowed && <MessageInfo summary={needsVerification ? 'Earlier cancellation outcome is unconfirmed.' : access.reason || 'Cancellation is unavailable for the selected role.'}><p>Cancellation requires an eligible Approver assigned to this DMR or existing GRN cancellation access. Use Cancel GRN to verify an earlier uncertain attempt without repeating the cancellation.</p></MessageInfo>}
    {!hasOriginal && <MessageInfo summary="Original Material Document and year required."><p>Refresh the confirmed GRN references before cancellation.</p></MessageInfo>}
  </div>;
}