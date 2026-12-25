import { useBrandLoading } from "@/hooks/useBrandLoading";
import { useWorkspaceEdits } from '@/lib/workspaceEdits';
import { getUserScope, rowInScope } from '@/lib/userScope';
import { postingScreen } from "@/lib/screenAccess";
import { useCallback, useEffect, useRef, useState } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { useAuth } from '@/lib/auth';
import { useSapApis } from '@/lib/sapApisStore';
import { supabase } from '@/integrations/supabase/client';
import { automaticPostingReady, loadReceiptPostings, postingCommand, postingStatusDetails, SAP_REJECTED_NOTE, type Posting, type PostingKind } from '@/lib/receiptPosting';
import { executeSapPosting } from '@/lib/sapPostingTransport';
import { recordReceiptEvent } from '@/lib/receiptHistory';
import { receiptDocumentSummary } from '@/lib/receiptWorklist';
import { receiptActorAllowed, type Approval } from '@/lib/receiptApprovals';
import { toast } from 'sonner';
import { sapResponseDetails } from '@/lib/grnPostResult';
import { approvalSapApis, approvalSapBody, needsApprovalSapPreparation, automaticApprovalTargets, automaticPostingBlock, savedSesPerformanceDate, type ApprovalPostingConfig } from '@/lib/approvalSapPosting';
import { readSapScoped } from '@/lib/sapConfiguredRead';
import { findGrnGate, grnGateReadPath } from '@/lib/grnGateData';
import { buildSchemaFromApi } from '@/lib/sapApiSchemas';
import { notifyReceiptUpdate, useReceiptUpdates } from '@/lib/receiptUpdates';
import { MessageInfo } from './MessageInfo';
import { GrnReceiptPreview } from './GrnReceiptPreview';
import { approvalGrnReceipt } from '@/lib/approvalGrnReceipt';
import type { GrnReceipt } from '@/lib/grnReceipt';
import { InfoIcon } from './InfoIcon';
import { PostedGrnCancelButton } from './PostedGrnCancelButton';
import { RefreshCw, Loader2 } from 'lucide-react';
import { useApprovalPostingStatus } from '@/hooks/useApprovalPostingStatus';
import { sapReceiptPosted, sapReceiptReferences, postingReleaseState, POSTING_RELEASE_WAIT_MS, type PostingRelease } from '@/lib/approvalPostingStatus';
import { Tabs, TabsContent, TabsList, TabsTrigger } from './ui/tabs';
import { SapPostingHistory } from './SapPostingHistory';
import { loadApprovalPostingConfigs } from '@/lib/approvalPostingConfig';
import { receiptPostingTargetAllowed } from '@/lib/receiptPostingTarget';

export function ReceiptPostingPanel({ gateId, approval, receiptType, readOnly = false, autoStart = false, onInteractionStateChange }: { gateId: string; approval: Approval | null; receiptType?: string; readOnly?: boolean; autoStart?: boolean; onInteractionStateChange?: (state: { busy: boolean; printOpen: boolean }) => void }) {
  const { can } = useAuth();
  const apis = useSapApis();
  const [allJobs, setJobs] = useState<Posting[]>([]);
  const type = approval?.receipt_type || receiptType;
  const jobs = allJobs.filter(job => receiptPostingTargetAllowed(type, job.kind));
  const [workflow, setWorkflow] = useState<{ gate: string; jobs: Posting[]; configs: ApprovalPostingConfig[] } | null>(null);
  const [historyVersion, setHistoryVersion] = useState(0);
  const [tab, setTab] = useState('posting');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [progress, setProgress] = useState('');
  const [statusVersion, setStatusVersion] = useState(0);
  const live = useApprovalPostingStatus(gateId, approval, apis, statusVersion);
  const continueLock = useRef(false);
  const posted = (kind: string) => (kind === 'GRN' || kind === 'SES') && (jobs.some(job => job.kind === kind && job.state === 'Posted') || !!live.row && sapReceiptPosted(live.row, kind));
  const permitted = (kind: PostingKind) => !readOnly && (can(postingScreen(kind), 'create') || live.actorAllowed);
  const [refreshing, setRefreshing] = useState(false);
  useBrandLoading(busy || refreshing || live.loading, busy ? progress || "Processing SAP posting…" : "Checking SAP posting status…", busy ? 20 : 0);
  const [releaseConfirm, setReleaseConfirm] = useState(false);
  const [clock, setClock] = useState(() => Date.now());
  const liveRow = live.loading || live.error ? null : live.row;
  // Live SAP evidence for an attempt with no saved result; the server and the pre-write SAP check decide again.
  const release = (kind: PostingKind): PostingRelease => postingReleaseState(jobs.find(job => job.kind === kind), liveRow, kind, clock);
  const kinds = (['GRN', 'SES'] as const).filter(kind => receiptPostingTargetAllowed(type, kind));
  const releasable = kinds.filter(kind => release(kind) === 'ready' && permitted(kind));
  const waiting = kinds.some(kind => release(kind) === 'wait');
  useEffect(() => {
    if (!waiting) return;
    const timer = setInterval(() => setClock(Date.now()), Math.min(15000, POSTING_RELEASE_WAIT_MS));
    return () => clearInterval(timer);
  }, [waiting]);
  const [receipt, setReceipt] = useState<GrnReceipt | null>(null);
  const [printError, setPrintError] = useState('');
  useEffect(() => { onInteractionStateChange?.({ busy, printOpen: receipt !== null }); }, [busy, receipt, onInteractionStateChange]);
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
  const [configs, setConfigs] = useState<ApprovalPostingConfig[]>([]);
  const coordinating = useRef<string | null>(null);
  const [targetErrors, setTargetErrors] = useState<Partial<Record<PostingKind, string>>>({});
  const [performanceDate, setPerformanceDate] = useState('');
  useWorkspaceEdits(!!performanceDate || !!note, busy);
  const [loadedGate, setLoadedGate] = useState<string | null>(null);
  useEffect(() => {
    setLoadedGate(null); setWorkflow(null); setTab('posting'); setJobs([]); setReview(null); setConfirmation(null); setConfigs([]); setTargetErrors({}); setPerformanceDate(''); setError(''); setReceipt(null); setPrintError(''); setBusy(false); setReleaseConfirm(false);
    return () => { controllers.current.forEach(controller => controller.abort()); controllers.current.clear(); };
  }, [gateId]);
  const load = useCallback(async (advanceWorkflow = false) => {
    try {
      const [loadedJobs, settings] = await Promise.all([
        loadReceiptPostings(gateId),
        approval ? loadApprovalPostingConfigs(approval.plant_id, approval.receipt_type) : Promise.resolve([]),
      ]);
      if (currentGate.current !== gateId) return;
      const matchingSettings = settings.filter(row => receiptPostingTargetAllowed(type, row.posting_kind));
      setJobs(loadedJobs); setConfigs(matchingSettings); setLoadedGate(gateId); setHistoryVersion(v => v + 1);
      if (advanceWorkflow) setWorkflow({ gate: gateId, jobs: loadedJobs.filter(job => receiptPostingTargetAllowed(type, job.kind)), configs: matchingSettings });
      return loadedJobs;
    }
    catch (e) { if (currentGate.current === gateId) { setLoadedGate(null); setError((e as { message?: string }).message ?? 'Posting status could not be loaded'); } }
  }, [gateId, approval?.plant_id, approval?.receipt_type, type]);
  useEffect(() => { void load(autoStart && !readOnly); }, [load, approval?.updated_at, autoStart, readOnly]);
  useReceiptUpdates(() => void load());
  const targets = automaticApprovalTargets(approval, configs);
  const selectedPerformanceDate = performanceDate || savedSesPerformanceDate(jobs);
  const blocked = configs.filter(config => !releasable.includes(config.posting_kind as PostingKind) && release(config.posting_kind as PostingKind) !== 'wait').map(config => { const reason = automaticPostingBlock(approval, config, jobs); return reason ? `${config.posting_kind}: ${reason}` : ''; }).filter(Boolean).join('\n');
  const run = useCallback(async (job: Posting, automatic: boolean) => {
    if (readOnly || posted(job.kind) || !receiptPostingTargetAllowed(type, job.kind)) return;
    if (getUserScope() && (!approval || !rowInScope(approval, getUserScope()))) return;
    if (job.gate_id !== gateId || currentGate.current !== gateId || (!automatic && !can(postingScreen(job.kind), 'create'))) return;
    const api = apis.find(a => a.name === job.api_name && a.endpoint === job.endpoint && a.status === 'Active' && a.method === 'POST');
    if (!api) { setError('Prepared SAP action changed or is inactive; review API Settings.'); return; }
    setConfirmation(null);
    setError('');
    setBusy(true);
    setProgress(`Posting ${job.kind}…`);
    const controller = new AbortController();
    controllers.current.add(controller);
    try {
      const result = await executeSapPosting(api, gateId, job.request_body as Record<string, unknown>, job, automatic);
      if (controller.signal.aborted || currentGate.current !== gateId) return;
      if (!result.ok) setTargetErrors(old => ({ ...old, [job.kind]: sapResponseDetails(result).map(detail => `${detail.label}: ${detail.value}`).join('\n') }));
      else {
        setTargetErrors(old => ({ ...old, [job.kind]: '' }));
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
      setStatusVersion(v => v + 1);
    } catch (e) { if (!controller.signal.aborted && currentGate.current === gateId) { setTargetErrors(old => ({ ...old, [job.kind]: (e as { message?: string }).message ?? 'SAP posting failed.' })); await load(); } }
    finally { controllers.current.delete(controller); if (!controller.signal.aborted && currentGate.current === gateId && coordinating.current !== gateId) { setBusy(false); setProgress(''); } }
  }, [apis, gateId, load, can, approval, type, readOnly, live.row]);
  useEffect(() => {
    if (readOnly || live.loading || live.error || !live.row || busy || coordinating.current === gateId || !apis.length || workflow?.gate !== gateId || approval?.gate_id !== gateId) return;
    const activeTargets = automaticApprovalTargets(approval, workflow.configs).filter(kind => {
      const setting = workflow.configs.find(row => row.posting_kind === kind);
      const date = performanceDate || savedSesPerformanceDate(workflow.jobs);
      if (!permitted(kind) || posted(kind) || !setting || automaticPostingBlock(approval, setting, workflow.jobs) || (kind === 'SES' && !date)) return false;
      if (needsApprovalSapPreparation(approval, setting, workflow.jobs)) return !preparation.current.has(`${gateId}:${approval.round}:${kind}:${date}`);
      const job = workflow.jobs.find(row => row.kind === kind);
      return !!job && automaticPostingReady(job, approval) && !attempted.current.has(`${job.id}:${job.updated_at}`);
    });
    if (!activeTargets.length) return;
    const snapshot = workflow;
    coordinating.current = gateId;
    const controller = new AbortController();
    controllers.current.add(controller);
    async function coordinate() {
      setBusy(true);
      setProgress('Preparing SAP posting…');
      try {
        for (const kind of activeTargets) {
          if (controller.signal.aborted || currentGate.current !== gateId) return;
          const setting = snapshot.configs.find(row => row.posting_kind === kind);
          if (!setting || automaticPostingBlock(approval, setting, snapshot.jobs)) continue;
          const date = performanceDate || savedSesPerformanceDate(snapshot.jobs);
          if (kind === 'SES' && !date) continue;
          let job = snapshot.jobs.find(row => row.kind === kind);
          try {
            if (!can(postingScreen(kind), 'create')) {
              if (!approval || !await receiptActorAllowed(gateId, approval.role_ids.length)) continue;
            }
            if (needsApprovalSapPreparation(approval, setting, snapshot.jobs)) {
              setProgress(`Preparing ${kind}…`);
              const key = `${gateId}:${approval?.round}:${kind}:${date}`;
              if (preparation.current.has(key)) continue;
              preparation.current.add(key);
              const { api, reader } = approvalSapApis(apis, kind);
              const schema = buildSchemaFromApi(reader);
              const readController = new AbortController();
              controllers.current.add(readController);
              const timeout = setTimeout(() => readController.abort(), 30000);
              let rows: Record<string, unknown>[];
              try { rows = await readSapScoped(reader, grnGateReadPath(reader, schema.childKey), readController.signal); }
              finally { clearTimeout(timeout); controllers.current.delete(readController); }
              if (controller.signal.aborted || currentGate.current !== gateId) return;
              const dmr = findGrnGate(rows, gateId, reader.rowKey || 'gate_id');
              if (!dmr) throw new Error('DMR not found in SAP; no posting sent.');
              const body = approvalSapBody(kind, api, dmr, schema.childKey, date);
              job = await postingCommand(gateId, kind, 'prepare', { api, body, automatic: true });
              notifyReceiptUpdate();
            }
            if (!job || !automaticPostingReady(job, approval)) continue;
            const key = `${job.id}:${job.updated_at}`;
            if (attempted.current.has(key)) continue;
            attempted.current.add(key);
            setTargetErrors(old => ({ ...old, [kind]: '' }));
            await run(job, true);
          } catch (e) {
            if (!controller.signal.aborted && currentGate.current === gateId) setTargetErrors(old => ({ ...old, [kind]: (e as { message?: string }).message ?? 'Automatic posting could not proceed.' }));
          }
        }
      } finally {
        controllers.current.delete(controller);
        if (coordinating.current === gateId) coordinating.current = null;
        if (!controller.signal.aborted && currentGate.current === gateId) { setBusy(false); setProgress(''); }
      }
    }
    void coordinate();
  }, [workflow, approval, apis, can, gateId, performanceDate, run, load, busy, readOnly, live]);
  async function refreshStatus() {
    setRefreshing(true);
    setError('');
    setStatusVersion(v => v + 1);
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
    if (readOnly || busy) return;
    setBusy(true);
    setProgress('Recording verification…');
    try {
      await postingCommand(gateId, job.kind as PostingKind, 'reconcile', {
        documents: outcome === 'Posted' ? [{ [job.kind === 'SES' ? 'service_entry_sheet' : 'material_doc']: document.trim() }] : [], note,
      });
      setReview(null); setDocument(''); setNote(''); preparation.current.clear(); attempted.current.clear(); setTargetErrors({}); setStatusVersion(v => v + 1); notifyReceiptUpdate(); await load(true); toast.success('SAP verification recorded');
    } catch (e) { toast.error((e as { message?: string }).message ?? 'Verification could not be saved'); }
    finally { setBusy(false); setProgress(''); }
  }
  const adminCanVerify = !readOnly && can('role_management', 'edit');
  const outcomeUnconfirmed = jobs.some(job => ['Uncertain', 'InFlight'].includes(job.state));
  const unresolved = outcomeUnconfirmed && kinds.some(kind => ['unreadable', 'posted'].includes(release(kind)) || (release(kind) === 'ready' && !permitted(kind)));
  const pendingTargets = targets.filter(kind => !posted(kind));
  const preparationIssue = pendingTargets.map(kind => {
    const config = configs.find(row => row.posting_kind === kind);
    if (!config || !live.row || !(needsApprovalSapPreparation(approval, config, jobs) || releasable.includes(kind))) return '';
    try { const { api } = approvalSapApis(apis, kind); approvalSapBody(kind, api, live.row, live.childKey, selectedPerformanceDate); return ''; }
    catch (e) { return (e as { message?: string }).message ?? 'Required posting details are missing.'; }
  }).filter(Boolean).join('\n');
  const canContinue = !readOnly && loadedGate === gateId && !live.loading && !live.error && !!live.row && !preparationIssue && pendingTargets.some(kind => {
    const config = configs.find(row => row.posting_kind === kind);
    return permitted(kind) && !!config && (releasable.includes(kind) || !automaticPostingBlock(approval, config, jobs) && (needsApprovalSapPreparation(approval, config, jobs) || jobs.some(job => job.kind === kind && automaticPostingReady(job, approval))));
  });
  const canRelease = !readOnly && loadedGate === gateId && releasable.length > 0;
  async function continuePosting(confirmed = false) {
    if (continueLock.current || busy || coordinating.current === gateId || refreshing || !(canContinue || canRelease)) return;
    if (releasable.length && !confirmed) { setReleaseConfirm(true); return; }
    setReleaseConfirm(false);
    continueLock.current = true;
    setBusy(true); setProgress('Preparing SAP posting…');
    preparation.current.clear(); attempted.current.clear(); setError(''); setTargetErrors({});
    try {
      for (const kind of releasable) await postingCommand(gateId, kind, 'release');
      if (releasable.length) { setStatusVersion(v => v + 1); notifyReceiptUpdate(); }
      await load(true);
    } catch (e) { setError((e as { message?: string }).message ?? 'The earlier attempt could not be released.'); await load(); }
    finally { continueLock.current = false; setBusy(false); setProgress(''); }
  }
  function statusLabel(job: Posting) {
    if (['Uncertain', 'InFlight'].includes(job.state)) return 'Outcome unconfirmed';
    if (job.state === 'NeedsPreparation') return (job.review_note ?? '').startsWith(SAP_REJECTED_NOTE) ? 'Failed — not posted' : 'Preparation required';
    if (job.state === 'Prepared') return 'Ready to post';
    return job.state;
  }
  return <section className="space-y-3 border-t pt-3" aria-label="SAP posting">
    <div className="flex flex-wrap items-center justify-between gap-2">
      <h3 className="font-semibold">SAP posting</h3>
      <div className="flex items-center gap-1"><Button variant="outline" size="sm" disabled={busy || refreshing} aria-busy={refreshing} onClick={() => void refreshStatus()}><RefreshCw className={`h-4 w-4 ${refreshing ? 'motion-safe:animate-spin' : ''}`} />{refreshing ? 'Refreshing…' : 'Refresh'}</Button><InfoIcon label="Refresh"><p>Reloads SAP posting status, saved requests, settings and history through read-only checks. It does not post, cancel, or record a verified outcome.</p><p>An unconfirmed outcome remains blocked until it has been checked and recorded.</p></InfoIcon></div>
    </div>
    <div className="space-y-2" aria-label="Current SAP status">
      <p className="text-xs font-semibold uppercase text-muted-foreground">Current status</p>
      {!busy && loadedGate === gateId && configs.filter(config => !jobs.some(job => job.kind === config.posting_kind) && !posted(config.posting_kind as PostingKind)).map(config => <p key={config.posting_kind} className="text-sm">{config.posting_kind} · {config.posting_mode === 'Manual' ? 'Manual posting' : approval?.status !== 'Approved' ? 'Waiting for final approval' : config.posting_kind === 'SES' && !selectedPerformanceDate ? 'Performance Date required' : live.loading || live.error ? 'Status not yet confirmed' : 'Not posted'}</p>)}
      {live.loading && <p role="status" className="flex items-center gap-2 text-sm"><Loader2 aria-hidden="true" className="h-4 w-4 motion-safe:animate-spin" />Checking SAP posting status…</p>}
      {live.error && <MessageInfo summary="SAP posting status could not be checked."><p>{live.error}</p></MessageInfo>}
      {(['GRN', 'SES'] as const).filter(kind => receiptPostingTargetAllowed(type, kind) && posted(kind) && !jobs.some(job => job.kind === kind && job.state === 'Posted')).map(kind => <div key={kind} className="space-y-1"><p className="text-sm font-medium">{kind} · Posted</p>{live.row && <dl className="text-sm">{postingStatusDetails({ documents: [sapReceiptReferences(live.row)], verified_cancellation: null }, gateId).map((detail, i) => <div key={i} className="flex flex-wrap gap-x-2"><dt className="text-muted-foreground">{detail.label === 'DMR No' ? 'DR ID' : detail.label}</dt><dd>{detail.value}</dd></div>)}</dl>}</div>)}
      {loadedGate !== gateId ? <p role="status" className="text-sm text-muted-foreground">SAP status unavailable.</p> : !jobs.length && !(['GRN', 'SES'] as const).some(kind => receiptPostingTargetAllowed(type, kind) && posted(kind)) ? !busy && <p className="text-sm">{approval?.status === 'Approved' ? live.loading || live.error ? 'Posting status not yet confirmed.' : 'Not posted — no prepared request.' : 'Pending — waiting for final approval.'}</p> : jobs.map(job => <div key={job.id} className="space-y-1">
        <p className={`text-sm font-medium ${['Uncertain', 'InFlight'].includes(job.state) ? 'text-destructive' : ''}`}>{job.kind} · {statusLabel(job)}</p>
        <dl className="space-y-1 text-sm">{postingStatusDetails(job, gateId).map((detail, i) => <div key={i} className="flex flex-wrap gap-x-2"><dt className="text-muted-foreground">{detail.label === 'DMR No' ? 'DR ID' : detail.label}</dt><dd className="break-all">{detail.value}</dd></div>)}</dl>
      </div>)}
    </div>
    {busy && <p role="status" aria-live="polite" className="flex items-center gap-2 text-sm"><Loader2 aria-hidden="true" className="h-4 w-4 motion-safe:animate-spin" />{progress || 'Processing…'}</p>}
    {error && <MessageInfo summary="SAP posting could not proceed."><p className="whitespace-pre-wrap">{error}</p></MessageInfo>}
    {(['GRN','SES'] as const).map(kind => targetErrors[kind] && <MessageInfo key={kind} summary={`${kind} posting could not proceed.`}><p className="whitespace-pre-wrap">{targetErrors[kind]}</p></MessageInfo>)}
    {printError && <MessageInfo summary="GRN print form unavailable."><p>{printError}</p><p>No additional SAP posting will be sent. After confirming the Material Document, open All DMR and choose Reprint GRN.</p></MessageInfo>}
    <Tabs value={tab} onValueChange={setTab}>
      <TabsList className="grid w-full grid-cols-3"><TabsTrigger value="posting">Posting</TabsTrigger><TabsTrigger value="cancellation">Cancellation</TabsTrigger><TabsTrigger value="history">History</TabsTrigger></TabsList>
      <TabsContent value="posting" forceMount className="space-y-3 data-[state=inactive]:hidden">
        {releasable.length > 0 && <MessageInfo summary="SAP shows not posted — you can post.">
          <p>The earlier attempt has no saved result, but the live SAP check shows no document and no posted status for this DMR.</p>
          <p>SAP is read again immediately before sending. If it shows the DMR as posted at that moment, nothing is sent.</p>
        </MessageInfo>}
        {waiting && <MessageInfo summary="Earlier attempt may still be running."><p>Posting becomes available two minutes after the earlier attempt started, so a slow request cannot be duplicated. No action is needed; this updates by itself.</p></MessageInfo>}
        {(blocked || unresolved) && <MessageInfo summary={unresolved ? 'SAP posting outcome is unconfirmed.' : 'SAP verification or preparation required.'}>
          <p>{blocked || 'The earlier SAP request has no confirmed outcome. Another posting is blocked to prevent duplicates.'}</p>
          {unresolved && <>
            <p>Administrator access allows recording a checked result; it does not confirm whether SAP created a document.</p>
            <p>{adminCanVerify ? 'Check the document in SAP, then record the result below using Record SAP outcome.' : 'Ask an authorized administrator to check this DMR in SAP and record the result.'}</p>
            <p>If SAP created the document, choose Posted in SAP and enter its actual document number and a verification note. Do not post again.</p>
            <p>Only if SAP confirms no document was created, choose Not posted in SAP and enter the verification note. Eligible automatic posting can then resume. You do not need to approve an already-approved receipt again.</p>
            <p>Refresh only reloads data. It does not verify SAP or remove this safety lock.</p>
          </>}
        </MessageInfo>}
        {configs.map(config => <p key={config.posting_kind} className="text-sm text-muted-foreground">{config.posting_kind} · {config.posting_mode === 'Automatic' ? 'Automatic after approval' : 'Manual'}</p>)}
        {configs.some(config => config.posting_kind === 'SES' && config.posting_mode === 'Automatic') && !jobs.some(job => job.kind === 'SES' && ['Posted','Uncertain','InFlight'].includes(job.state)) && <div className="space-y-2">
          {!selectedPerformanceDate && <MessageInfo summary="Performance Date required for SES."><p>Select the shared Performance Date to prepare the approved receipt for automatic SES posting. No SAP request is sent without this date.</p></MessageInfo>}
          <label className="block text-sm font-medium" htmlFor="approval-ses-performance-date">Shared Performance Date</label>
          <Input id="approval-ses-performance-date" type="date" value={selectedPerformanceDate} disabled={busy || readOnly} onChange={e => setPerformanceDate(e.target.value)} />
        </div>}
        {!readOnly && pendingTargets.length > 0 && <div className="flex items-center gap-1"><Button variant="success" aria-busy={busy} disabled={busy || refreshing || !canContinue} onClick={() => void continuePosting()}>{busy && <Loader2 aria-hidden="true" className="h-4 w-4 motion-safe:animate-spin" />}Auto post</Button><InfoIcon label="Continue automatic posting"><p>Resumes preparation and the configured SAP posting for an already finally approved receipt. This can send a real SAP posting request and open the GRN print form after success. Existing duplicate and verification checks still apply.</p></InfoIcon></div>}
        {!readOnly && pendingTargets.length > 0 && !canContinue && !busy && <MessageInfo summary={live.loading ? 'Checking posting eligibility…' : waiting ? 'Earlier attempt may still be running.' : outcomeUnconfirmed ? 'Verify the SAP outcome before posting.' : 'Auto post is unavailable.'}><p>{live.error || preparationIssue || blocked || (!pendingTargets.some(permitted) ? 'Only the eligible final approver or a user with posting permission can post.' : 'Refresh settings and verify required posting details before continuing.')}</p></MessageInfo>}
        {!readOnly && canRelease && !releasable.some(kind => pendingTargets.includes(kind)) && <div className="flex items-center gap-1"><Button variant="outline" disabled={busy || refreshing} onClick={() => void continuePosting()}>Allow new posting</Button><InfoIcon label="Allow new posting"><p>Clears the unconfirmed status because SAP shows this DMR is not posted. This sends nothing to SAP; posting stays manual.</p></InfoIcon></div>}
        {!readOnly && releaseConfirm && <div role="group" aria-label="Confirm posting after SAP check" className="space-y-2"><p className="text-sm">SAP shows DMR {gateId} is not posted. {releasable.some(kind => pendingTargets.includes(kind)) ? 'Post now?' : 'Allow a new posting?'}</p><div className="flex gap-2"><Button variant="success" disabled={busy} onClick={() => void continuePosting(true)}>{releasable.some(kind => pendingTargets.includes(kind)) ? 'Yes, post now' : 'Yes, allow'}</Button><Button variant="outline" disabled={busy} onClick={() => setReleaseConfirm(false)}>No</Button></div></div>}
        {readOnly && approval?.status === 'Approved' && loadedGate === gateId && pendingTargets.length > 0 && <p className="text-sm text-muted-foreground">Open Approvals to post this receipt.</p>}
        {jobs.map(job => <div key={job.id} className="space-y-2">
          {job.review_note && <p className="whitespace-pre-wrap break-words text-sm text-muted-foreground">{job.review_note}</p>}
          {!readOnly && !live.loading && !live.error && !posted(job.kind) && job.state === 'Prepared' && (!approval || approval.status === 'Approved') && can(postingScreen(job.kind), 'create') && <Button variant="success" disabled={busy} onClick={() => setConfirmation(job.id)}>Post prepared {job.kind}</Button>}
          {!readOnly && confirmation === job.id && <div role="group" aria-label="Confirm SAP posting" className="space-y-2"><p className="text-sm">Post {job.kind} for DMR {gateId}?</p><div className="flex gap-2"><Button variant="success" disabled={busy} onClick={() => void run(job, false)}>Yes, post</Button><Button variant="outline" disabled={busy} onClick={() => setConfirmation(null)}>No</Button></div></div>}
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
        {readOnly ? <p className="text-sm text-muted-foreground">Posting status is read-only.</p> : type === 'DSR' ? <p className="text-sm text-muted-foreground">SES cancellation is not available yet.</p> : <>
        {jobs.filter(job => job.kind === 'GRN').map(job => <div key={job.id} className="space-y-3">
          <PostedGrnCancelButton job={job} approvalRound={approval?.round ?? null} refreshVersion={historyVersion} disabled={busy || refreshing} onBusyChange={setBusy} onChanged={() => void load()} />
          {job.state === 'Cancelled' && job.verified_cancellation && <MessageInfo summary="Cancellation verified."><p>Reposting requires a new manual request or a fresh approval round. Nothing is reposted by viewing this tab or clicking Refresh.</p></MessageInfo>}
          {!['Posted', 'Cancelled'].includes(job.state) && <p className="text-sm text-muted-foreground">Cancellation is unavailable until a successful GRN posting is confirmed.</p>}
        </div>)}
        {!jobs.some(job => job.kind === 'GRN') && <p className="text-sm text-muted-foreground">No posted GRN available to cancel.</p>}
        </>}
      </TabsContent>
      <TabsContent value="history" forceMount className="data-[state=inactive]:hidden"><SapPostingHistory gateId={gateId} version={historyVersion} jobs={allJobs} /></TabsContent>
    </Tabs>
    {receipt && <GrnReceiptPreview receipt={receipt} onClose={() => setReceipt(null)} />}
  </section>;
}
