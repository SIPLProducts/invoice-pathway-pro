import { useCallback, useEffect, useRef, useState } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { useAuth } from '@/lib/auth';
import { useSapApis } from '@/lib/sapApisStore';
import { supabase } from '@/integrations/supabase/client';
import { automaticPostingReady, loadReceiptPostings, postingCommand, postingStatusDetails, type Posting, type PostingKind } from '@/lib/receiptPosting';
import { executeSapPosting } from '@/lib/sapPostingTransport';
import { recordReceiptEvent } from '@/lib/receiptHistory';
import { receiptDocumentSummary } from '@/lib/receiptWorklist';
import type { Approval } from '@/lib/receiptApprovals';
import { toast } from 'sonner';
import { sapResponseDetails } from '@/lib/grnPostResult';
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
import { RefreshCw } from 'lucide-react';
import { Tabs, TabsContent, TabsList, TabsTrigger } from './ui/tabs';
import { SapPostingHistory } from './SapPostingHistory';

export function ReceiptPostingPanel({ gateId, approval }: { gateId: string; approval: Approval | null }) {
  const { can } = useAuth();
  const apis = useSapApis();
  const [jobs, setJobs] = useState<Posting[]>([]);
  const [workflow, setWorkflow] = useState<{ gate: string; jobs: Posting[]; config: ApprovalPostingConfig | null } | null>(null);
  const [historyVersion, setHistoryVersion] = useState(0);
  const [tab, setTab] = useState('posting');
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
    setLoadedGate(null); setWorkflow(null); setTab('posting'); setJobs([]); setReview(null); setConfirmation(null); setConfig(null); setPerformanceDate(''); setError(''); setReceipt(null); setPrintError(''); setBusy(false);
    return () => { controllers.current.forEach(controller => controller.abort()); controllers.current.clear(); };
  }, [gateId]);
  const load = useCallback(async (advanceWorkflow = false) => {
    try {
      const [loadedJobs, settings] = await Promise.all([
        loadReceiptPostings(gateId),
        approval ? supabase.from('approval_hierarchies').select('posting_kind,posting_mode').eq('plant_id', approval.plant_id).eq('receipt_type', approval.receipt_type).maybeSingle() : Promise.resolve({ data: null, error: null }),
      ]);
      if (settings.error) throw settings.error;
      if (currentGate.current !== gateId) return;
      setJobs(loadedJobs); setConfig(settings.data); setLoadedGate(gateId); setHistoryVersion(v => v + 1);
      if (advanceWorkflow) setWorkflow({ gate: gateId, jobs: loadedJobs, config: settings.data });
      return loadedJobs;
    }
    catch (e) { if (currentGate.current === gateId) { setLoadedGate(null); setError((e as { message?: string }).message ?? 'Posting status could not be loaded'); } }
  }, [gateId, approval?.plant_id, approval?.receipt_type]);
  useEffect(() => { void load(true); }, [load, approval?.updated_at]);
  useReceiptUpdates(() => void load());
  const target = automaticApprovalTarget(approval, config);
  const selectedPerformanceDate = performanceDate || savedSesPerformanceDate(jobs);
  const blocked = automaticPostingBlock(approval, config, jobs);
  const workflowJobs = workflow?.jobs ?? [];
  const workflowConfig = workflow?.config ?? null;
  const workflowTarget = automaticApprovalTarget(approval, workflowConfig);
  const workflowBlocked = automaticPostingBlock(approval, workflowConfig, workflowJobs);
  const workflowPerformanceDate = performanceDate || savedSesPerformanceDate(workflowJobs);
  useEffect(() => {
    if (busy || !apis.length || workflow?.gate !== gateId || approval?.gate_id !== gateId || !workflowTarget || !needsApprovalSapPreparation(approval, workflowConfig, workflowJobs)) return;
    if (workflowTarget === 'SES' && !workflowPerformanceDate) return;
    const key = `${gateId}:${approval.round}:${workflowTarget}:${workflowPerformanceDate}`;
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
        const { api, reader } = approvalSapApis(apis, workflowTarget);
        const schema = buildSchemaFromApi(reader);
        const rows = await readSapConfigured(reader, grnGateReadPath(reader, schema.childKey), controller.signal);
        if (controller.signal.aborted || currentGate.current !== gateId) return;
        const dmr = findGrnGate(rows, gateId, reader.rowKey || 'gate_id');
        if (!dmr) throw new Error('DMR not found in SAP; no posting sent.');
        const body = approvalSapBody(workflowTarget, api, dmr, schema.childKey, workflowPerformanceDate);
        await postingCommand(gateId, workflowTarget, 'prepare', { api, body, automatic: true });
        if (currentGate.current !== gateId || controller.signal.aborted) return;
        setError('');
        notifyReceiptUpdate();
        await load(true);
      } catch (e) {
        if (!controller.signal.aborted && currentGate.current === gateId) setError((e as { message?: string }).message ?? 'Automatic SAP posting could not be prepared.');
      } finally { clearTimeout(timeout); controllers.current.delete(controller); }
    }
    void prepare();
    // The per-round attempt is not restarted by rerenders or refresh notifications.
  }, [approval, apis, busy, can, gateId, load, workflow, workflowJobs, workflowConfig, workflowTarget, workflowPerformanceDate]);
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
    if (busy || workflow?.gate !== gateId || workflowBlocked || !workflowTarget) return;
    const job = workflowJobs.find(j => j.kind === workflowTarget && automaticPostingReady(j, approval) && !attempted.current.has(`${j.id}:${j.updated_at}`));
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
  }, [workflow, workflowJobs, approval, apis, busy, can, run, gateId, workflowBlocked, workflowTarget]);
  async function refreshStatus() {
    setRefreshing(true);
    setError('');
    try {
      const loaded = await load();
      if (currentGate.current !== gateId) return;
      if (!loaded) { toast.error('Posting status could not be refreshed. See the information message.'); return; }
      if (loaded.some(job => job.state === 'Uncertain' || job.state === 'InFlight')) {
        toast.warning('Status refreshed. SAP outcome is still unconfirmed; no SAP request sent.');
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
      setReview(null); setDocument(''); setNote(''); notifyReceiptUpdate(); await load(true); toast.success('SAP verification recorded');
    } catch (e) { toast.error((e as { message?: string }).message ?? 'Verification could not be saved'); }
    finally { setBusy(false); }
  }
  const adminCanVerify = can('role_management', 'edit');
  const outcomeUnconfirmed = jobs.some(job => ['Uncertain', 'InFlight'].includes(job.state));
  const canContinue = !!target && !blocked && (needsApprovalSapPreparation(approval, config, jobs) || jobs.some(job => job.kind === target && automaticPostingReady(job, approval)));
  async function continuePosting() {
    if (busy || refreshing || !canContinue) return;
    preparation.current.clear();
    setError('');
    await load(true);
  }
  function statusLabel(job: Posting) {
    if (['Uncertain', 'InFlight'].includes(job.state)) return 'Outcome unconfirmed';
    if (job.state === 'NeedsPreparation') return 'Preparation required';
    if (job.state === 'Prepared') return 'Ready to post';
    return job.state;
  }
  return <section className="space-y-3 border-t pt-3" aria-label="SAP posting">
    <div className="flex flex-wrap items-center justify-between gap-2">
      <h3 className="font-semibold">SAP posting</h3>
      <div className="flex items-center gap-1"><Button variant="outline" size="sm" disabled={busy || refreshing} aria-busy={refreshing} onClick={() => void refreshStatus()}><RefreshCw className={`h-4 w-4 ${refreshing ? 'motion-safe:animate-spin' : ''}`} />{refreshing ? 'Refreshing…' : 'Refresh'}</Button><InfoIcon label="Refresh"><p>Reloads saved posting status, settings and history only. It does not post, cancel, check cancellation in SAP, or record a verified outcome.</p><p>An unconfirmed outcome remains blocked until it has been checked and recorded.</p></InfoIcon></div>
    </div>
    <div className="space-y-2" aria-label="Current SAP status">
      <p className="text-xs font-semibold uppercase text-muted-foreground">Current status</p>
      {loadedGate !== gateId ? <p role="status" className="text-sm text-muted-foreground">SAP status unavailable.</p> : !jobs.length ? <p className="text-sm">{approval?.status === 'Approved' ? 'Not posted — no prepared request.' : 'Pending — waiting for final approval.'}</p> : jobs.map(job => <div key={job.id} className="space-y-1">
        <p className={`text-sm font-medium ${['Uncertain', 'InFlight'].includes(job.state) ? 'text-destructive' : ''}`}>{job.kind} · {statusLabel(job)}</p>
        <dl className="space-y-1 text-sm">{postingStatusDetails(job, gateId).map((detail, i) => <div key={i} className="flex flex-wrap gap-x-2"><dt className="text-muted-foreground">{detail.label}</dt><dd className="break-all">{detail.value}</dd></div>)}</dl>
      </div>)}
    </div>
    {error && <MessageInfo summary="SAP posting could not proceed."><p className="whitespace-pre-wrap">{error}</p></MessageInfo>}
    {printError && <MessageInfo summary="GRN print form unavailable."><p>{printError}</p><p>No additional SAP posting will be sent. After confirming the Material Document, open All DMR and choose Reprint GRN.</p></MessageInfo>}
    <Tabs value={tab} onValueChange={setTab}>
      <TabsList className="grid w-full grid-cols-3"><TabsTrigger value="posting">Posting</TabsTrigger><TabsTrigger value="cancellation">Cancellation</TabsTrigger><TabsTrigger value="history">History</TabsTrigger></TabsList>
      <TabsContent value="posting" forceMount className="space-y-3 data-[state=inactive]:hidden">
        {(blocked || outcomeUnconfirmed) && <MessageInfo summary={outcomeUnconfirmed ? 'SAP posting outcome is unconfirmed.' : 'SAP verification or preparation required.'}>
          <p>{blocked || 'The earlier SAP request has no confirmed outcome. Another posting is blocked to prevent duplicates.'}</p>
          {outcomeUnconfirmed && <>
            <p>Administrator access allows recording a checked result; it does not confirm whether SAP created a document.</p>
            <p>{adminCanVerify ? 'Check the document in SAP, then record the result below using Record SAP outcome.' : 'Ask an authorized administrator to check this DMR in SAP and record the result.'}</p>
            <p>If SAP created the document, choose Posted in SAP and enter its actual document number and a verification note. Do not post again.</p>
            <p>Only if SAP confirms no document was created, choose Not posted in SAP and enter the verification note. Eligible automatic posting can then resume. You do not need to approve an already-approved receipt again.</p>
            <p>Refresh only reloads data. It does not verify SAP or remove this safety lock.</p>
          </>}
        </MessageInfo>}
        {config && <p className="text-sm text-muted-foreground">Configured posting: {config.posting_kind === 'None' ? 'Existing manual screens' : config.posting_kind} · {config.posting_mode === 'Automatic' ? 'Automatic after approval' : 'Manual'}</p>}
        {target === 'SES' && needsApprovalSapPreparation(approval, config, jobs) && <div className="space-y-2">
          {!selectedPerformanceDate && <MessageInfo summary="Performance Date required for SES."><p>Select the shared Performance Date to prepare the approved receipt for automatic SES posting. No SAP request is sent without this date.</p></MessageInfo>}
          <label className="block text-sm font-medium" htmlFor="approval-ses-performance-date">Shared Performance Date</label>
          <Input id="approval-ses-performance-date" type="date" value={selectedPerformanceDate} disabled={busy} onChange={e => setPerformanceDate(e.target.value)} />
        </div>}
        {canContinue && <div className="flex items-center gap-1"><Button variant="success" disabled={busy || refreshing || (target === 'SES' && !selectedPerformanceDate)} onClick={() => void continuePosting()}>Continue automatic posting</Button><InfoIcon label="Continue automatic posting"><p>Resumes preparation and the configured SAP posting for an already finally approved receipt. This can send a real SAP posting request and open the GRN print form after success. Existing duplicate and verification checks still apply.</p></InfoIcon></div>}
        {jobs.map(job => <div key={job.id} className="space-y-2">
          {job.review_note && <p className="whitespace-pre-wrap break-words text-sm text-muted-foreground">{job.review_note}</p>}
          {job.state === 'Prepared' && (!approval || approval.status === 'Approved') && can('grn', 'create') && <Button variant="success" disabled={busy} onClick={() => setConfirmation(job.id)}>Post prepared {job.kind}</Button>}
          {confirmation === job.id && <div role="group" aria-label="Confirm SAP posting" className="space-y-2"><p className="text-sm">Post {job.kind} for DMR {gateId}?</p><div className="flex gap-2"><Button variant="success" disabled={busy} onClick={() => void run(job, false)}>Yes, post</Button><Button variant="outline" disabled={busy} onClick={() => setConfirmation(null)}>No</Button></div></div>}
          {['InFlight', 'Uncertain', 'Posted'].includes(job.state) && adminCanVerify && <div className="space-y-2 border-t pt-3">
            <h4 className="text-sm font-semibold">SAP outcome verification</h4>
            <div className="flex items-center gap-1"><Button variant="outline" disabled={busy} onClick={() => setReview(review === job.id ? null : job.id)}>Record SAP outcome</Button><InfoIcon label="Record SAP outcome"><p>Record an outcome you have already checked in SAP. This does not query SAP, cancel a GRN, or send a posting request.</p><p>Being an administrator does not clear uncertainty automatically. Recording Not posted in SAP can allow eligible automatic posting to resume, so choose it only after checking SAP.</p></InfoIcon></div>
            {review === job.id && <div className="space-y-2">
              <Select value={outcome} onValueChange={setOutcome} disabled={busy}><SelectTrigger aria-label="Verified SAP outcome"><SelectValue /></SelectTrigger><SelectContent><SelectItem value="Posted">Posted in SAP</SelectItem><SelectItem value="NotPosted">Not posted in SAP</SelectItem></SelectContent></Select>
              {outcome === 'Posted' && <Input aria-label="Verified SAP document" placeholder={job.kind === 'SES' ? 'Service entry sheet number' : 'Material document number'} value={document} onChange={e => setDocument(e.target.value)} disabled={busy} />}
              <Textarea aria-label="SAP verification reason" placeholder="SAP verification reference and reason" maxLength={2000} value={note} onChange={e => setNote(e.target.value)} disabled={busy} />
              <Button variant="warning" disabled={busy || note.trim().length < 5 || (outcome === 'Posted' && !document.trim())} onClick={() => void reconcile(job)}>Confirm verified outcome</Button>
            </div>}
          </div>}
        </div>)}
      </TabsContent>
      <TabsContent value="cancellation" forceMount className="space-y-3 data-[state=inactive]:hidden">
        {jobs.filter(job => job.kind === 'GRN').map(job => <div key={job.id} className="space-y-3">
          <PostedGrnCancelButton job={job} disabled={busy} onBusyChange={setBusy} onChanged={() => void load()} />
          {['Posted', 'Cancelled'].includes(job.state) && !job.verified_cancellation && <GrnCancellationButton gateId={gateId} disabled={busy} onVerified={() => void load()} />}
          {job.state === 'Cancelled' && job.verified_cancellation && <MessageInfo summary="Cancellation verified."><p>Reposting requires a new manual request or a fresh approval round. Nothing is reposted by viewing this tab or clicking Refresh.</p></MessageInfo>}
          {!['Posted', 'Cancelled'].includes(job.state) && <p className="text-sm text-muted-foreground">Cancellation is unavailable until a successful GRN posting is confirmed.</p>}
        </div>)}
        {!jobs.some(job => job.kind === 'GRN') && <p className="text-sm text-muted-foreground">No posted GRN available to cancel.</p>}
      </TabsContent>
      <TabsContent value="history" forceMount className="data-[state=inactive]:hidden"><SapPostingHistory gateId={gateId} version={historyVersion} jobs={jobs} /></TabsContent>
    </Tabs>
    {receipt && <GrnReceiptPreview receipt={receipt} onClose={() => setReceipt(null)} />}
  </section>;
}
