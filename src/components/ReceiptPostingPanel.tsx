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
import { approvalSapApis, approvalSapBody, needsApprovalSapPreparation, automaticApprovalTarget, automaticPostingBlock, savedSesPerformanceDate, type ApprovalPostingConfig } from '@/lib/approvalSapPosting';
import { readSapConfigured } from '@/lib/sapConfiguredRead';
import { findGrnGate, grnGateReadPath } from '@/lib/grnGateData';
import { buildSchemaFromApi } from '@/lib/sapApiSchemas';
import { notifyReceiptUpdate, useReceiptUpdates } from '@/lib/receiptUpdates';
import { GrnCancellationButton } from './GrnCancellationButton';
import { MessageInfo } from './MessageInfo';
import { GrnReceiptPreview } from './GrnReceiptPreview';
import { approvalGrnReceipt } from '@/lib/approvalGrnReceipt';
import type { GrnReceipt } from '@/lib/grnReceipt';
import { InfoIcon } from './InfoIcon';
import { PostedGrnCancelButton } from './PostedGrnCancelButton';

export function ReceiptPostingPanel({ gateId, approval }: { gateId: string; approval: Approval | null }) {
  const { can } = useAuth();
  const apis = useSapApis();
  const [jobs, setJobs] = useState<Posting[]>([]);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [receipt, setReceipt] = useState<GrnReceipt | null>(null);
  const [printError, setPrintError] = useState('');
  const [review, setReview] = useState<string | null>(null);
  const [outcome, setOutcome] = useState('Posted');
  const [document, setDocument] = useState('');
  const [note, setNote] = useState('');
  const [confirmation, setConfirmation] = useState<string | null>(null);
  const attempted = useRef(new Set<string>());
  const preparation = useRef(new Set<string>());
  const controllers = useRef(new Set<AbortController>());
  const currentGate = useRef(gateId);
  currentGate.current = gateId;
  const [config, setConfig] = useState<ApprovalPostingConfig | null>(null);
  const [performanceDate, setPerformanceDate] = useState('');
  const [loadedGate, setLoadedGate] = useState<string | null>(null);
  useEffect(() => {
    setLoadedGate(null); setConfig(null); setPerformanceDate(''); setError(''); setReceipt(null); setPrintError(''); setBusy(false);
    return () => { controllers.current.forEach(controller => controller.abort()); controllers.current.clear(); };
  }, [gateId]);
  const load = useCallback(async () => {
    try {
      const [loadedJobs, settings] = await Promise.all([
        loadReceiptPostings(gateId),
        approval ? supabase.from('approval_hierarchies').select('posting_kind,posting_mode').eq('plant_id', approval.plant_id).eq('receipt_type', approval.receipt_type).maybeSingle() : Promise.resolve({ data: null, error: null }),
      ]);
      if (settings.error) throw settings.error;
      if (currentGate.current !== gateId) return;
      setJobs(loadedJobs); setConfig(settings.data); setLoadedGate(gateId);
      return loadedJobs;
    }
    catch (e) { if (currentGate.current === gateId) { setLoadedGate(null); setError((e as { message?: string }).message ?? 'Posting status could not be loaded'); } }
  }, [gateId, approval?.plant_id, approval?.receipt_type]);
  useEffect(() => { void load(); }, [load, approval?.updated_at]);
  useReceiptUpdates(() => void load());
  const target = automaticApprovalTarget(approval, config);
  const selectedPerformanceDate = performanceDate || savedSesPerformanceDate(jobs);
  const blocked = automaticPostingBlock(approval, config, jobs);
  useEffect(() => {
    if (busy || !apis.length || loadedGate !== gateId || approval?.gate_id !== gateId || !target || !needsApprovalSapPreparation(approval, config, jobs)) return;
    if (target === 'SES' && !selectedPerformanceDate) return;
    const key = `${gateId}:${approval.round}:${target}:${selectedPerformanceDate}`;
    if (preparation.current.has(key)) return;
    preparation.current.add(key);
    const controller = new AbortController();
    controllers.current.add(controller);
    const timeout = setTimeout(() => controller.abort(), 30000);
    async function prepare() {
      try {
        if (!approval) return;
        const role = approval.role_ids[approval.role_ids.length - 1];
        if (!can('grn', 'create')) {
          if (!role) throw new Error('Only an authorized final approver or SAP posting user can post this receipt.');
          const allowed = await supabase.rpc('approval_actor_allowed', { _plant: approval.plant_id, _role: role });
          if (allowed.error) throw allowed.error;
          if (!allowed.data) throw new Error('Only an authorized final approver or SAP posting user can post this receipt.');
        }
        const { api, reader } = approvalSapApis(apis, target);
        const schema = buildSchemaFromApi(reader);
        const rows = await readSapConfigured(reader, grnGateReadPath(reader, schema.childKey), controller.signal);
        if (controller.signal.aborted || currentGate.current !== gateId) return;
        const dmr = findGrnGate(rows, gateId, reader.rowKey || 'gate_id');
        if (!dmr) throw new Error('DMR not found in SAP; no posting sent.');
        const body = approvalSapBody(target, api, dmr, schema.childKey, selectedPerformanceDate);
        await postingCommand(gateId, target, 'prepare', { api, body, automatic: true });
        if (currentGate.current !== gateId || controller.signal.aborted) return;
        setError('');
        notifyReceiptUpdate();
        await load();
      } catch (e) {
        if (!controller.signal.aborted && currentGate.current === gateId) setError((e as { message?: string }).message ?? 'Automatic SAP posting could not be prepared.');
      } finally { clearTimeout(timeout); controllers.current.delete(controller); }
    }
    void prepare();
    // The per-round attempt is not restarted by rerenders or refresh notifications.
  }, [approval, apis, busy, can, gateId, jobs, load, loadedGate, config, target, selectedPerformanceDate]);
  const run = useCallback(async (job: Posting, automatic: boolean) => {
    if (job.gate_id !== gateId || currentGate.current !== gateId) return;
    const api = apis.find(a => a.name === job.api_name && a.endpoint === job.endpoint && a.status === 'Active' && a.method === 'POST');
    if (!api) { setError('Prepared SAP action changed or is inactive; review API Settings.'); return; }
    setConfirmation(null);
    setError('');
    setBusy(true);
    const controller = new AbortController();
    controllers.current.add(controller);
    try {
      const result = await executeSapPosting(api, gateId, job.request_body as Record<string, unknown>, job, automatic);
      if (controller.signal.aborted || currentGate.current !== gateId) return;
      if (!result.ok) setError(sapResponseDetails(result).map(detail => `${detail.label}: ${detail.value}`).join('\n'));
      else {
        const documents = result.documents ?? [];
        try {
          const printed = approvalGrnReceipt(gateId, job.kind, automatic, job.request_body as Record<string, unknown>, result);
          if (printed) { setPrintError(''); setReceipt(printed); }
        } catch (e) { setPrintError(e instanceof Error ? e.message : 'The GRN print form could not be prepared.'); }
        try { await recordReceiptEvent(gateId, job.kind === 'GRN' ? 'grn_posted' : 'ses_posted', receiptDocumentSummary(documents)); }
        catch { toast.warning('SAP posting succeeded, but its history could not be updated.'); }
        await load();
        toast.success(`${job.kind} posted`);
      }
      if (result.bookkeepingWarning) toast.warning(result.bookkeepingWarning);
      await load();
    } catch (e) { if (!controller.signal.aborted && currentGate.current === gateId) { setError((e as { message?: string }).message ?? 'SAP posting failed.'); await load(); } }
    finally { controllers.current.delete(controller); if (!controller.signal.aborted && currentGate.current === gateId) setBusy(false); }
  }, [apis, gateId, load]);
  useEffect(() => {
    if (busy || loadedGate !== gateId || blocked || !target) return;
    const job = jobs.find(j => j.kind === target && automaticPostingReady(j, approval) && !attempted.current.has(`${j.id}:${j.updated_at}`));
    if (!job || !approval || approval.gate_id !== gateId || !apis.some(a => a.name === job.api_name && a.endpoint === job.endpoint)) return;
    const key = `${job.id}:${job.updated_at}`;
    attempted.current.add(key);
    async function dispatch() {
      const role = approval ? approval.role_ids[approval.role_ids.length - 1] : undefined;
      if (!can('grn', 'create') && role && approval) {
        const result = await supabase.rpc('approval_actor_allowed', { _plant: approval.plant_id, _role: role });
        if (result.error || !result.data) return;
      } else if (!can('grn', 'create')) return;
      if (job && currentGate.current === gateId) await run(job, true);
    }
    void dispatch();
  }, [jobs, approval, apis, busy, can, run, loadedGate, gateId, blocked, target]);
  async function refreshStatus() {
    setRefreshing(true);
    setError('');
    preparation.current.clear();
    try {
      const loaded = await load();
      if (currentGate.current !== gateId) return;
      if (!loaded) { toast.error('Posting status could not be refreshed. See the information message.'); return; }
      if (loaded.some(job => job.state === 'Uncertain' || job.state === 'InFlight')) {
        toast.warning('Status refreshed: SAP outcome still needs administrator verification. No retry sent.');
      } else {
        toast.success('SAP posting status refreshed.');
      }
    } finally { if (currentGate.current === gateId) setRefreshing(false); }
  }
  async function reconcile(job: Posting) {
    setBusy(true);
    try {
      await postingCommand(gateId, job.kind as PostingKind, 'reconcile', {
        documents: outcome === 'Posted' ? [{ [job.kind === 'SES' ? 'service_entry_sheet' : 'material_doc']: document.trim() }] : [], note,
      });
      setReview(null); setDocument(''); setNote(''); notifyReceiptUpdate(); await load(); toast.success('SAP verification recorded');
    } catch (e) { toast.error((e as { message?: string }).message ?? 'Verification could not be saved'); }
    finally { setBusy(false); }
  }
  return <section className="space-y-3 border-t pt-3"><h3 className="font-semibold">SAP posting</h3>
    {error && <MessageInfo summary="SAP posting could not proceed."><p className="whitespace-pre-wrap">{error}</p></MessageInfo>}
    {printError && <MessageInfo summary="GRN print form unavailable."><p>{printError}</p><p>No additional SAP posting will be sent. After confirming the Material Document, open All DMR, find this DMR, and choose Reprint GRN from its three-dot menu.</p></MessageInfo>}
    {blocked && <MessageInfo summary={jobs.some(job => job.kind === target && ['Uncertain', 'InFlight'].includes(job.state)) ? "SAP outcome not confirmed — administrator check required." : "SAP verification or preparation required."}>
      <p>{blocked}</p>
      {jobs.some(job => job.kind === target && ['Uncertain', 'InFlight'].includes(job.state)) && <>
        <p>The portal cannot confirm whether the earlier request created a SAP document. Approval is complete, but another posting is blocked to prevent a duplicate.</p>
        <p>Ask an administrator to check this DMR in SAP, then click Record checked SAP outcome (Record SAP verification in older versions).</p>
        <p>If SAP created the document: choose Posted in SAP, enter its actual document number and a verification note, then confirm. Do not post again.</p>
        <p>Only if SAP confirms no document was created: choose Not posted in SAP, enter the verification note, and confirm. An authorized final approver or SAP posting user can then refresh this approved receipt to resume eligible automatic posting.</p>
        <p>Refresh only reloads the saved status; it cannot verify SAP or remove this safety lock. You do not need to approve this receipt again.</p>
      </>}
    </MessageInfo>}
    {target === 'SES' && needsApprovalSapPreparation(approval, config, jobs) && <div className="space-y-2">
      {!selectedPerformanceDate && <MessageInfo summary="Performance Date required for SES."><p>Select the shared Performance Date to prepare the approved receipt for automatic SES posting. You can also prepare it before final approval in Service Entry; its saved date will be reused. No SAP request is sent without this date.</p></MessageInfo>}
      <label className="block text-sm font-medium" htmlFor="approval-ses-performance-date">Shared Performance Date</label>
      <Input id="approval-ses-performance-date" type="date" value={selectedPerformanceDate} disabled={busy} onChange={e => setPerformanceDate(e.target.value)} />
    </div>}
    {!jobs.length ? <p className="text-sm text-muted-foreground">No prepared posting request.</p> : jobs.map(job => <div key={job.id} className="space-y-2">
      <p className="text-sm font-medium">{job.kind} · {job.mode} · {job.state === 'InFlight' ? 'Sent — awaiting verification' : job.state === 'NeedsPreparation' ? 'Prepare request again' : job.state}</p>
      {job.review_note && <p className="break-words text-sm text-muted-foreground">{job.review_note}</p>}
      {Array.isArray(job.documents) && job.documents.length > 0 && <dl className="space-y-1 text-sm">{grnResultDetails(job.documents.filter((row): row is Record<string, string> => !!row && typeof row === 'object' && !Array.isArray(row)) as Record<string, unknown>[], gateId).map((detail, i) => <div key={i} className="flex flex-wrap gap-x-2"><dt className="text-muted-foreground">{detail.label}</dt><dd className="break-all">{detail.value}</dd></div>)}</dl>}
      <div className="flex flex-wrap gap-2">
        {job.kind === 'GRN' && <PostedGrnCancelButton job={job} disabled={busy} onBusyChange={setBusy} onChanged={()=>void load()}/>}
        {job.kind === 'GRN' && job.state === 'Posted' && <GrnCancellationButton gateId={gateId} disabled={busy} onVerified={()=>void load()}/>}
        {job.state === 'Prepared' && (!approval || approval.status === 'Approved') && can('grn', 'create') && <Button variant="success" disabled={busy} onClick={() => setConfirmation(job.id)}>Post prepared {job.kind}</Button>}
        {['InFlight', 'Uncertain', 'Posted'].includes(job.state) && can('role_management', 'edit') && <div className="flex items-center gap-1"><Button variant="outline" disabled={busy} onClick={() => setReview(job.id)}>Record checked SAP outcome</Button><InfoIcon label="Record checked SAP outcome"><p>An authorized administrator records an outcome they have already checked in SAP.</p><p>This button does not check SAP automatically, cancel a GRN or send a posting request.</p></InfoIcon></div>}
      </div>
      {confirmation === job.id && <div role="group" aria-label="Confirm SAP posting" className="space-y-2"><p className="text-sm">Post {job.kind} for DMR {gateId}?</p><div className="flex gap-2"><Button variant="success" disabled={busy} onClick={() => void run(job, false)}>Yes, post</Button><Button variant="outline" disabled={busy} onClick={() => setConfirmation(null)}>No</Button></div></div>}
      {review === job.id && <div className="space-y-2">
        <Select value={outcome} onValueChange={setOutcome} disabled={busy}><SelectTrigger aria-label="Verified SAP outcome"><SelectValue /></SelectTrigger><SelectContent><SelectItem value="Posted">Posted in SAP</SelectItem><SelectItem value="NotPosted">Not posted in SAP</SelectItem></SelectContent></Select>
        {outcome === 'Posted' && <Input aria-label="Verified SAP document" placeholder={job.kind === 'SES' ? 'Service entry sheet number' : 'Material document number'} value={document} onChange={e => setDocument(e.target.value)} disabled={busy} />}
        <Textarea aria-label="SAP verification reason" placeholder="SAP verification reference and reason" maxLength={2000} value={note} onChange={e => setNote(e.target.value)} disabled={busy} />
        <Button variant="warning" disabled={busy || note.trim().length < 5 || (outcome === 'Posted' && !document.trim())} onClick={() => void reconcile(job)}>Confirm verified outcome</Button>
      </div>}
    </div>)}
    <div className="flex items-center gap-1"><Button variant="outline" size="sm" disabled={busy || refreshing} onClick={() => void refreshStatus()}>{refreshing ? "Refreshing…" : "Refresh SAP posting status"}</Button><InfoIcon label="Refresh SAP posting status"><p>Reloads the portal’s saved SAP posting status. It does not check SAP cancellation evidence or cancel a GRN.</p><p>For a finally approved receipt configured for automatic posting, refreshing can resume eligible preparation or posting through the existing guarded automatic workflow.</p></InfoIcon></div>
    {receipt && <GrnReceiptPreview receipt={receipt} onClose={() => setReceipt(null)}/>}
  </section>;
}