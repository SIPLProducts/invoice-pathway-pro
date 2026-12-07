import { useCallback, useEffect, useRef, useState } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { useAuth } from '@/lib/auth';
import { useSapApis } from '@/lib/sapApisStore';
import { supabase } from '@/integrations/supabase/client';
import { automaticPostingReady, loadReceiptPostings, postingCommand, type Posting, type PostingKind } from '@/lib/receiptPosting';
import { executeSapPosting } from '@/lib/sapPostingTransport';
import { recordReceiptEvent } from '@/lib/receiptHistory';
import { receiptDocumentSummary } from '@/lib/receiptWorklist';
import type { Approval } from '@/lib/receiptApprovals';
import { toast } from 'sonner';
import { grnResultDetails, sapResponseDetails } from '@/lib/grnPostResult';
import { alertError, alertSuccess } from '@/lib/alerts';

export function ReceiptPostingPanel({ gateId, approval }: { gateId: string; approval: Approval | null }) {
  const { can } = useAuth();
  const apis = useSapApis();
  const [jobs, setJobs] = useState<Posting[]>([]);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [review, setReview] = useState<string | null>(null);
  const [outcome, setOutcome] = useState('Posted');
  const [document, setDocument] = useState('');
  const [note, setNote] = useState('');
  const [confirmation, setConfirmation] = useState<string | null>(null);
  const attempted = useRef(new Set<string>());
  const load = useCallback(async () => {
    try { setJobs(await loadReceiptPostings(gateId)); setError(''); }
    catch (e) { setError((e as { message?: string }).message ?? 'Posting status could not be loaded'); }
  }, [gateId]);
  useEffect(() => { void load(); }, [load, approval?.updated_at]);
  const run = useCallback(async (job: Posting, automatic: boolean) => {
    const api = apis.find(a => a.name === job.api_name && a.endpoint === job.endpoint && a.status === 'Active' && a.method === 'POST');
    if (!api) { setError('Prepared SAP action changed or is inactive; review API Settings.'); return; }
    setConfirmation(null);
    setBusy(true);
    try {
      const result = await executeSapPosting(api, gateId, job.request_body as Record<string, unknown>, job, automatic);
      if (!result.ok) await alertError(`${job.kind} posting failed`, sapResponseDetails(result));
      else {
        const documents = result.documents ?? [];
        await recordReceiptEvent(gateId, job.kind === 'GRN' ? 'grn_posted' : 'ses_posted', receiptDocumentSummary(documents));
        await alertSuccess(`${job.kind} posted`, sapResponseDetails(result, grnResultDetails(documents, gateId)));
      }
      if (result.bookkeepingWarning) toast.warning(result.bookkeepingWarning);
      await load();
    } finally { setBusy(false); }
  }, [apis, gateId, load]);
  useEffect(() => {
    if (busy) return;
    const job = jobs.find(j => automaticPostingReady(j, approval) && !attempted.current.has(`${j.id}:${j.updated_at}`));
    if (!job || !approval || !apis.some(a => a.name === job.api_name && a.endpoint === job.endpoint)) return;
    const key = `${job.id}:${job.updated_at}`;
    attempted.current.add(key);
    async function dispatch() {
      const role = approval ? approval.role_ids[approval.role_ids.length - 1] : undefined;
      if (!can('grn', 'create') && role && approval) {
        const result = await supabase.rpc('approval_actor_allowed', { _plant: approval.plant_id, _role: role });
        if (result.error || !result.data) return;
      } else if (!can('grn', 'create')) return;
      if (job) await run(job, true);
    }
    void dispatch();
  }, [jobs, approval, apis, busy, can, run]);
  async function reconcile(job: Posting) {
    setBusy(true);
    try {
      await postingCommand(gateId, job.kind as PostingKind, 'reconcile', {
        documents: outcome === 'Posted' ? [{ [job.kind === 'SES' ? 'service_entry_sheet' : 'material_doc']: document.trim() }] : [], note,
      });
      setReview(null); setDocument(''); setNote(''); await load(); toast.success('SAP verification recorded');
    } catch (e) { toast.error((e as { message?: string }).message ?? 'Verification could not be saved'); }
    finally { setBusy(false); }
  }
  return <section className="space-y-3 border-t pt-3"><h3 className="font-semibold">SAP posting</h3>
    {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
    {!jobs.length ? <p className="text-sm text-muted-foreground">No prepared posting request.</p> : jobs.map(job => <div key={job.id} className="space-y-2">
      <p className="text-sm font-medium">{job.kind} · {job.mode} · {job.state === 'InFlight' ? 'Sent — awaiting verification' : job.state === 'NeedsPreparation' ? 'Prepare request again' : job.state}</p>
      {job.review_note && <p className="break-words text-sm text-muted-foreground">{job.review_note}</p>}
      {Array.isArray(job.documents) && job.documents.length > 0 && <dl className="space-y-1 text-sm">{grnResultDetails(job.documents.filter((row): row is Record<string, string> => !!row && typeof row === 'object' && !Array.isArray(row)) as Record<string, unknown>[], gateId).map((detail, i) => <div key={i} className="flex flex-wrap gap-x-2"><dt className="text-muted-foreground">{detail.label}</dt><dd className="break-all">{detail.value}</dd></div>)}</dl>}
      <div className="flex flex-wrap gap-2">
        {job.state === 'Prepared' && (!approval || approval.status === 'Approved') && can('grn', 'create') && <Button variant="success" disabled={busy} onClick={() => setConfirmation(job.id)}>Post prepared {job.kind}</Button>}
        {['InFlight', 'Uncertain', 'Posted'].includes(job.state) && can('role_management', 'edit') && <Button variant="outline" disabled={busy} onClick={() => setReview(job.id)}>Record SAP verification</Button>}
      </div>
      {confirmation === job.id && <div role="group" aria-label="Confirm SAP posting" className="space-y-2"><p className="text-sm">Post {job.kind} for DMR {gateId}?</p><div className="flex gap-2"><Button variant="success" disabled={busy} onClick={() => void run(job, false)}>Yes, post</Button><Button variant="outline" disabled={busy} onClick={() => setConfirmation(null)}>No</Button></div></div>}
      {review === job.id && <div className="space-y-2">
        <Select value={outcome} onValueChange={setOutcome} disabled={busy}><SelectTrigger aria-label="Verified SAP outcome"><SelectValue /></SelectTrigger><SelectContent><SelectItem value="Posted">Posted in SAP</SelectItem><SelectItem value="NotPosted">Not posted in SAP</SelectItem></SelectContent></Select>
        {outcome === 'Posted' && <Input aria-label="Verified SAP document" placeholder={job.kind === 'SES' ? 'Service entry sheet number' : 'Material document number'} value={document} onChange={e => setDocument(e.target.value)} disabled={busy} />}
        <Textarea aria-label="SAP verification reason" placeholder="SAP verification reference and reason" maxLength={2000} value={note} onChange={e => setNote(e.target.value)} disabled={busy} />
        <Button variant="warning" disabled={busy || note.trim().length < 5 || (outcome === 'Posted' && !document.trim())} onClick={() => void reconcile(job)}>Confirm verified outcome</Button>
      </div>}
    </div>)}
    <Button variant="outline" size="sm" disabled={busy} onClick={() => void load()}>Refresh posting status</Button>
  </section>;
}