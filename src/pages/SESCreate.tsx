import { useWorkspaceEdits } from '@/lib/workspaceEdits';
import { getUserScope, rowInScope } from '@/lib/userScope';
import { useAuth } from "@/lib/auth";
import { recordReceiptEvent } from "@/lib/receiptHistory";
import { receiptDocumentSummary } from "@/lib/receiptWorklist";
import { useEffect, useMemo, useRef, useState } from "react";
import { PageHeader } from "@/components/PageHeader";
import { emptyFilters, SesFilters, SesFilterValues } from "@/components/ses/SesFilters";
import { SesForm } from "@/components/ses/SesForm";
import { SesList } from "@/components/ses/SesList";
import { SesSheet } from "@/components/ses/sesTypes";
import { useSesGateSelection } from "@/hooks/useSesGateSelection";
import { SesGateSelection } from "@/components/ses/SesGateSelection";
import { SesAction, SesActions } from "@/components/ses/SesActions";
import { alertError, alertSuccess, confirmAction } from "@/lib/alerts";
import { sesGatePo, sesGateText, sesSheetFromGate } from "@/lib/sesGateData";
import { buildSesPostRequest } from "@/lib/sesPostRequest";
import { useGateApis } from "@/hooks/useGateApis";
import { useSapGrnPost } from "@/hooks/useSapGrnPost";
import { pickSameService } from "@/lib/sapTarget";
import { grnResultDetails } from "@/lib/grnPostResult";

const blank = (): SesSheet => ({ id: "", name: "", supplier: "", poNumber: "", postingDate: "", reference: "", documentStatus: "In Process (10)",
  approvalStatus: "Workflow not yet started (10)", createdBy: "", createdOn: "", origin: "Manual", editingStatus: "Draft", items: [] });

export default function SESCreate() {
  const {can} = useAuth();
  const canPost = can("ses_create", "create");
  const [sheets, setSheets] = useState<SesSheet[]>([]);
  const [draft, setDraft] = useState<SesFilterValues>(emptyFilters);
  const [applied, setApplied] = useState<SesFilterValues>(emptyFilters);
  const [open, setOpen] = useState<SesSheet | null>(null);
  const [openMode, setOpenMode] = useState<"edit" | "display">("edit");
  const [openTab, setOpenTab] = useState("general");
  const [action, setAction] = useState<SesAction>("post");
  const [resetVersion, setResetVersion] = useState(0);
  const { apis, selectedApi } = useGateApis();
  const selection = useSesGateSelection(draft.poNumber, !open);
  const initialGate = useRef(new URLSearchParams(window.location.search).get('gate'));
  useEffect(() => {
    const id = initialGate.current;
    if (!id || !selectedApi || selection.lookup.loading || selection.lookup.error) return;
    initialGate.current = null;
    void selection.pick(id);
    // Consume the navigation hint once after the complete configured read.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedApi, selection.lookup.loading, selection.lookup.error]);
  const postApi = useMemo(() => pickSameService(apis, selectedApi?.endpoint, (api) =>
    api.status === "Active" && api.method === "POST" && /postServiceEntrySheet/i.test(api.endpoint ?? "")) ?? null,
  [apis, selectedApi]);
  const sesPost = useSapGrnPost(postApi);
  const postLock = useRef(false);
  useWorkspaceEdits(!!open || !!selection.gate.row || !!draft.poNumber, sesPost.loading);
  const openSheet = (sheet: SesSheet, mode: "edit" | "display" = "edit", tab = "general") => {
    setOpenMode(mode); setOpenTab(tab); setOpen(sheet);
  };
  useEffect(() => {
    const row = selection.gate.row;
    if (row) setDraft((current) => ({ ...current, poNumber: sesGatePo(row, selection.childKey), supplier: sesGateText(row, "vendor_name", "vendor") }));
  }, [selection.gate.row, selection.childKey]);
  const clearFilters = () => { selection.reset(); setDraft(emptyFilters); setApplied(emptyFilters); };
  const freshScreen = (reload: boolean) => {
    clearFilters(); setOpen(null); setOpenMode("edit"); setOpenTab("general"); setAction("post"); setResetVersion((version) => version + 1);
    window.scrollTo({ top: 0, left: 0, behavior: "instant" });
    if (reload) selection.reload();
  };
  const resetScreen = async () => {
    if (sesPost.loading || !(await confirmAction("Reset the screen?", "All entered data will be cleared.", "Yes, reset", "warning"))) return;
    freshScreen(false);
  };
  const clearSelection = () => {
    selection.reset();
    setDraft((current) => ({ ...current, poNumber: "", supplier: "" }));
    setApplied((current) => ({ ...current, poNumber: "", supplier: "" }));
  };

  const filtered = useMemo(() => {
    const has = (v: string, q: string) => !q || v.toLowerCase().includes(q.toLowerCase());
    return sheets.filter((s) => has(s.supplier, applied.supplier) &&
      has(s.id, applied.sheet) && has(s.name, applied.name) && has(s.documentStatus, applied.docStatus) && has(s.approvalStatus, applied.approval) &&
      has(s.origin, applied.origin) && has(s.poNumber, applied.poNumber) && (!applied.from || s.createdOn.slice(0, 10) >= applied.from) && (!applied.to || s.createdOn.slice(0, 10) <= applied.to));
  }, [sheets, applied]);
  const selectedDraft = selection.gate.row ? { ...sesSheetFromGate(blank(), selection.gate.row, selection.childKey), gateId: selection.gate.id } : null;
  const listed = selectedDraft && !filtered.some((sheet) => sheet.gateId === selectedDraft.gateId) ? [selectedDraft, ...filtered] : filtered;

  const postSes = async (sheet: SesSheet | null, prepareOnly = false) => {
    if (!canPost || action !== "post" || sesPost.loading || postLock.current || !sheet?.gateId || (open && openMode === "display")) return;
    if (getUserScope() && (!selection.gate.row || !rowInScope(selection.gate.row, getUserScope()) || sheet.gateId !== selection.gate.id)) { await alertError('Selected plant required', 'Choose a DMR belonging to the selected plant.'); return; }
    postLock.current = true;
    try {
      if (!postApi) { await alertError("Post SES is not configured", "Configure an active postServiceEntrySheet POST API in SAP API Settings."); return; }
      let body: Record<string, string>;
      try { body = buildSesPostRequest(sheet); } catch (error) {
        if (!open) openSheet(sheet, "edit", "items");
        await alertError("Performance Date required", error instanceof Error ? error.message : String(error));
        return;
      }
      const id = sheet.gateId;
      if (!(await confirmAction(prepareOnly ? "Prepare SES posting?" : "Post SES?", [{ label: "DMR No", value: id }, { label: "Line item count", value: String(sheet.items.length) }], "Yes", "success", "No"))) return;
      const result = prepareOnly ? await sesPost.prepare(id, body) : await sesPost.post(id, body);
      if (!result.ok) { await alertError("Post SES failed", result.error); return; }
      if (result.prepared) { await alertSuccess("SES request prepared", "No SAP write sent. Posting is available with final approval."); return; }
      if (result.bookkeepingWarning) await alertError('Posting status needs review', result.bookkeepingWarning);
      const documents = result.documents ?? (result.data ? [result.data] : []);
      await recordReceiptEvent(id, "ses_posted", receiptDocumentSummary(documents));
      freshScreen(true);
      await alertSuccess("SES posted", grnResultDetails(documents, id));
    } finally { postLock.current = false; }
  };

  if (open) return (
    <SesForm key={open.id || open.gateId || "new"} initial={open} mode={openMode} initialTab={openTab} onBack={() => setOpen(null)} action={action} onReset={() => void resetScreen()}
      onPost={canPost ? (sheet) => void postSes(sheet) : undefined} onPrepare={canPost ? (sheet) => void postSes(sheet, true) : undefined} posting={sesPost.loading}
      onSaved={(s) => setSheets((all) => [s, ...all.filter((x) => x.id !== s.id && x.id !== open.id)])}
      onDeleted={(id) => { setSheets((all) => all.filter((x) => x.id !== id)); setOpen(null); }} />
  );
  return (
    <div className="space-y-4">
      <PageHeader title="Service Entry Sheets" description="Find existing service entry sheets or create a new one."
        actions={<SesActions action={action} onReset={() => void resetScreen()} onPost={() => void postSes(selectedDraft)} canPost={canPost && action === "post" && !!selectedDraft} busy={sesPost.loading} />} />
      <div className="grid min-w-0 items-start gap-4 md:grid-cols-12">
        <div className="min-w-0 md:col-span-8 lg:col-span-9">
          <SesFilters value={draft} onChange={setDraft} onGo={() => setApplied(draft)} onClear={clearFilters}
            onSearchPo={() => void selection.search()} poLoading={selection.lookup.loading || selection.gate.loading} action={action} onActionChange={setAction} />
        </div>
        <div className="min-w-0 md:col-span-4 lg:col-span-3">
          <SesGateSelection key={resetVersion} selection={selection} editing={!sesPost.loading} onClear={clearSelection} />
        </div>
      </div>
      <SesList key={resetVersion} sheets={listed} onOpen={openSheet} showCreate={!selection.gate.id} onCreate={() => openSheet(blank())} />
    </div>
  );
}
