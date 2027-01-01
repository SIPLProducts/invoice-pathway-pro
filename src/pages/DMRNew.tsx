import { focusWorkspacePlant, useWorkspaceEdits } from '@/lib/workspaceEdits';
import { useBrandLoading } from '@/hooks/useBrandLoading';
import { dmrCreateApi } from '@/lib/dmrCreateApi';
import { newUuid } from '@/lib/uuid';
import { scopeKey, scopeHasPlant, selectedScopePlants, getUserScope, plantProperty, rowInScope, scopePlantValue, useUserScope, workspacePlantLabel } from '@/lib/userScope';
import { useAuth } from "@/lib/auth";
import { MessageInfo } from "@/components/MessageInfo";
import { useDmrAttachment } from "@/hooks/useDmrAttachment";
import { movePendingInvoiceType } from "@/lib/dmrAttachments";
import { InvoiceTotalField } from "@/components/InvoiceTotalField";
import { capturedInvoiceValue, completeInvoiceLines, resolveInvoiceTotal, configuredInvoiceTotals, invoiceAmount } from "@/lib/invoiceTotals";
import { DmrOcrFiles } from "@/components/DmrOcrFiles";
import { useReceiptRegistration } from "@/hooks/useReceiptRegistration";
import { dmrEntryFields, dmrWritableHeaderFields, isEntryTypeField, isRemarksField, dmrEntryItems, dmrHeaderDefaults, dmrOcrHeader, isDmrHeaderWeight, isTransportModeField, TRANSPORT_MODES } from "@/lib/dmrEntryForm";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { vehicleDateTimePair, updateVehicleDateTime } from "@/lib/dmrVehicleDateTime";
import { DmrVehicleDateTimeField } from "@/components/DmrVehicleDateTimeField";
import { DmrReceivedDateField } from "@/components/DmrReceivedDateField";
import { invalidReceivedDate, receivedDateField, RECEIVED_DATE_ERROR } from "@/lib/dmrReceivedDate";
import { useDmrInvoiceCheck } from "@/hooks/useDmrInvoiceCheck";
import { useDmrDraft } from "@/hooks/useDmrDraft";
import { FolderOpen, RefreshCw } from "lucide-react";
import { useSapConnection } from "@/lib/sapConnection";
import { buildGateCreatePayload, isGateCreate } from "@/lib/gateCreatePayload";
import { useCallback, useEffect, useId, useMemo, useRef, useState } from "react";
import { alertError, alertSuccess, confirmAction } from "@/lib/alerts";
import { RECEIPT_TYPES, receiptEntryDirty, receiptSwitchNeedsConfirmation, receiptTypeFromState, type ReceiptType } from "@/lib/receiptEntry";
import { receiptInvoiceReference, receiptInvoicePoTable, validateReceiptPo, receiptReference } from "@/lib/receiptValidation";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { PageHeader } from "@/components/PageHeader";
import { Button } from "@/components/ui/button";
import { ArrowLeft, Save, Send, Plus, Trash2, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { useSapApis, GATE_AMOUNT_KEYS, type FieldDef, type SapApi } from "@/lib/sapApisStore";
import { useSapCreate } from "@/hooks/useSapCreate";
import { useSapPoLookup } from "@/hooks/useSapPoLookup";
import { inr } from "@/lib/format";
import { missingRequired } from "@/lib/fieldState";
import { lowConfidenceKeys } from "@/lib/llmSettings";
import { Textarea } from "@/components/ui/textarea";
import { QuantityInput } from "@/components/ui/quantity-input";
import { invalidQuantityFields, isQuantityField, isValidQuantity } from "@/lib/quantity";
import { createDmrLineItemSheet, isCreateDmrLineNumberField } from "@/lib/createDmrLineItemSheet";





type Row = Record<string, string | number | boolean>;

function emptyRowFromFields(fields: FieldDef[]): Row {
  const row: Row = {};
  for (const f of fields) {
    if (isCreateDmrLineNumberField(f.key)) continue;
    if (f.type === "number") row[f.key] = 0;
    else if (f.type === "boolean") row[f.key] = false;
    else row[f.key] = f.defaultValue ?? "";
  }
  return row;
}

const PO_NUMBER_FIELD: FieldDef = {
  key: "po_number",
  label: "PO Number",
  type: "string",
  showInForm: true,
};

function normKey(k: string): string {
  return k.toLowerCase().replace(/[\s_\-./]+/g, "");
}

/** SAP PO-line names that differ from the form's field names. */
const ITEM_ALIASES: Record<string, string[]> = {
  openqty: ["OpenQuantity"],
  quantity: ["OpenQuantity", "PoQuantity"],
  poquantity: ["PoQuantity"],
  materialscode: ["Material"],
  materialcode: ["Material"],
  materialsdescription: ["MaterialDesc"],
  materialdescription: ["MaterialDesc"],
  uom: ["Unit"],
  goodsreceiptquantity: ["GrQuantity"],
  grquantity: ["GrQuantity"],
  profitcenterplant: ["Plant"],
};
const HEADER_ALIASES: Record<string, string[]> = {
  vendor: ["vendor", "Vendor"],
  vendorcode: ["Vendor", "vendor"],
  gst: ["GstNumber", "Gstin", "VendorGst", "VendorGstin", "VendorGstNo"],
  gstnumber: ["Gst", "Gstin", "VendorGst", "VendorGstin", "VendorGstNo"],
  gstin: ["Gst", "GstNumber", "VendorGst", "VendorGstin", "VendorGstNo"],
  vendorgst: ["Gst", "GstNumber", "Gstin", "VendorGstin", "VendorGstNo"],
  vendorgstin: ["Gst", "GstNumber", "Gstin", "VendorGst", "VendorGstNo"],
  vendorgstno: ["Gst", "GstNumber", "Gstin", "VendorGst", "VendorGstin"],
  vendorname: ["vendor_name", "VendorName"],
  plant: ["Plant"],
};

export function lookupAlias(src: Row, key: string, aliases: Record<string, string[]>) {
  const want = normKey(key);
  for (const [k, v] of Object.entries(src)) if (normKey(k) === want) return v;
  for (const a of aliases[want] ?? []) {
    const hit = Object.entries(src).find(([k]) => normKey(k) === normKey(a));
    if (hit) return hit[1];
  }
  return undefined;
}

/** Map one SAP PO line onto the configured Line Item fields. */
export function mapPoLine(src: Row, fields: FieldDef[]): Row {
  const out: Row = {};
  for (const f of fields) {
    const v = lookupAlias(src, f.key, ITEM_ALIASES);
    if (v === undefined || v === null) continue;
    out[f.key] = f.type === "number" ? Number(v) || 0 : (v as Row[string]);
  }
  // Keep PO item / open qty for the SAP create body even when not shown as columns.
  const poItem = lookupAlias(src, "PoItem", {});
  if (poItem !== undefined && !("po_item" in out)) out.po_item = poItem as Row[string];
  const openQty = lookupAlias(src, "OpenQuantity", {});
  if (openQty !== undefined && !("open_quantity" in out)) out.open_quantity = openQty as Row[string];
  return out;
}

/** Keep only configured keys from a row. */
export function pickConfigured(row: Row, fields: FieldDef[]): Row {
  const out: Row = {};
  for (const f of fields) if (f.sendToSap !== false && f.key in row) out[f.key] = row[f.key];
  return out;
}

const isBlank = (v: unknown) => v === undefined || v === null || String(v).trim() === "";

/** First missing required field message, or null when all are filled. */
export function findMissingRequired(
  header: Row,
  items: Row[],
  headerFields: FieldDef[],
  itemFields: FieldDef[],
): string | null {
  for (const f of headerFields) {
    if (f.required && isBlank(header[f.key])) return `${f.label || f.key} is required`;
  }
  for (let i = 0; i < items.length; i++) {
    for (const f of itemFields) {
      if (f.required && isBlank(items[i][f.key])) return `Line ${i + 1}: ${f.label || f.key} is required`;
    }
  }
  return null;
}

const PO_DEFAULTS: Row = {
  [PO_NUMBER_FIELD.key]: "",
};

function coerce(v: string, type: FieldDef["type"]): string | number | boolean {
  if (type === "number") return v === "" ? 0 : Number(v);
  if (type === "boolean") return v === "true";
  return v;
}

export default function DMRNew() {
  const navigate = useNavigate();
  const location = useLocation();
  const { user } = useAuth();
  const [receiptType, setReceiptType] = useState<ReceiptType>(() => receiptTypeFromState(location.state));
  const [switching, setSwitching] = useState(false);
  const state = useRef({ dirty: false, busy: false });
  const switchLock = useRef(false);
  const reportState = useCallback((dirty: boolean, busy: boolean) => { state.current = { dirty, busy }; }, []);
  const switchType = async (next: ReceiptType) => {
    if (next === receiptType || state.current.busy || switchLock.current) return;
    switchLock.current = true;
    setSwitching(true);
    try {
      if (receiptSwitchNeedsConfirmation(receiptType, next, state.current.dirty)) {
        const confirmed = await confirmAction("Discard unsaved entries?", `Switch to ${next} and clear the current form?`, "Yes, switch", "warning");
        if (!confirmed) return;
      }
      if (user?.id) {
        try { movePendingInvoiceType(localStorage, user.id, receiptType, next); }
        catch { toast.error("The pending attachment could not be moved. Keep this tab open and retry."); return; }
      }
      // Discard OCR field values, but retain the original files for the newly selected receipt type.
      const pendingToken = (location.state as { invoiceToken?: string } | null)?.invoiceToken;
      navigate(location.pathname, { replace: true, state: { receiptType: next, ...(pendingToken ? { invoiceToken: pendingToken } : {}) } });
      state.current = { dirty: false, busy: false };
      setReceiptType(next);
    } finally {
      switchLock.current = false;
      setSwitching(false);
    }
  };
  return <ReceiptEntryForm key={`${user?.id ?? ''}:${receiptType}`} receiptType={receiptType} switching={switching} onSwitch={switchType} reportState={reportState} />;
}

function ReceiptEntryForm({ receiptType, switching, onSwitch, reportState }: {
  receiptType: ReceiptType;
  switching: boolean;
  onSwitch: (type: ReceiptType) => Promise<void>;
  reportState: (dirty: boolean, busy: boolean) => void;
}) {
  // Subscribe so a freshly loaded global connection updates submission eligibility.
  useSapConnection();
  const navigate = useNavigate();
  const apis = useSapApis();
  const api = useMemo(() => dmrCreateApi(apis), [apis]);

  // If request fields are missing, allow user to derive them from response fields (in-memory only).
  const [derivedHeaderFields, setDerivedHeaderFields] = useState<FieldDef[] | null>(null);
  const [derivedItemFields, setDerivedItemFields] = useState<FieldDef[] | null>(null);

  const headerFieldsRaw = dmrWritableHeaderFields((
    derivedHeaderFields ??
    api?.requestHeaderFields ??
    []
  ).filter((f) => f.key && (f.showInForm !== false || isEntryTypeField(f.key))), isGateCreate(api?.endpoint, api?.childKey));
  const itemFieldsRaw = (
    derivedItemFields ??
    api?.requestItemFields ??
    []
  ).filter((f) => f.showInForm !== false && f.key);
  // Retain hidden contract values separately from visible fields.
  const formFields = dmrEntryFields(headerFieldsRaw, GATE_AMOUNT_KEYS, true, receiptType);
  const headerFields = formFields.headerFields;
  const configuredItemFields = itemFieldsRaw.filter((field) => !isDmrHeaderWeight(field.key));
  const gateCreate = isGateCreate(api?.endpoint, api?.childKey);
  // The supplied sheet governs the built-in Gate item schema; custom Gate schemas keep their own fields.
  const useLineItemSheet = gateCreate && configuredItemFields.some((field) => ["goods_receipt_quantity", "materials_code"].includes(field.key));
  const itemFields = useLineItemSheet ? createDmrLineItemSheet(configuredItemFields) : configuredItemFields;

  const scope = useUserScope();
  const plantKey = plantProperty({ ...api, requestHeaderFields: headerFields } as SapApi);
  const initialHeader = (fields: FieldDef[]) => {
    const defaults = dmrHeaderDefaults({ ...emptyRowFromFields(fields), ...PO_DEFAULTS }, fields, receiptType);
    const plants = selectedScopePlants(scope);
    if (plantKey && plants.length === 1 && !defaults[plantKey]) defaults[plantKey] = plants[0].code;
    return defaults;
  };
  const [header, setHeader] = useState<Row>(() => initialHeader(headerFields));
  const defaultPlant = selectedScopePlants(scope).length === 1 ? selectedScopePlants(scope)[0].code : '';
  useEffect(() => {
    if (!plantKey || !defaultPlant) return;
    // Settings and assignments may arrive after mount; never overwrite an invoice/PO plant or manual edit.
    setHeader(previous => isBlank(previous[plantKey]) ? { ...previous, [plantKey]: defaultPlant } : previous);
  }, [plantKey, defaultPlant]);
  // Settings may arrive after mount; initialize newly introduced EntryType keys only.
  const entryTypeKeys = headerFields.filter(field => field.key.toLowerCase().replace(/[_\s-]/g, "") === "entrytype").map(field => field.key).join("|");
  useEffect(() => {
    if (!entryTypeKeys) return;
    setHeader(previous => {
      const missing = headerFields.filter(field => !Object.prototype.hasOwnProperty.call(previous, field.key));
      const defaults = dmrHeaderDefaults(emptyRowFromFields(missing), missing, receiptType);
      return { ...defaults, ...previous };
    });
    // The key list changes when saved settings introduce a new EntryType property.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [entryTypeKeys, receiptType]);
  const [items, setItems] = useState<Row[]>(() =>
    itemFields.length ? [emptyRowFromFields(itemFields)] : [],
  );
  useEffect(() => {
    if (!useLineItemSheet || !itemFields.length || items.length) return;
    setItems([emptyRowFromFields(itemFields)]);
    // The built-in field list can arrive after the first render; initialize only an empty table.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [useLineItemSheet, itemFields.length, items.length]);

  const amountKeys = new Set<string>(GATE_AMOUNT_KEYS as readonly string[]);
  const amountFields = headerFields.filter((f) => amountKeys.has(f.key));


  const num = (v: unknown) => (typeof v === "number" ? v : Number(v) || 0);
  const totalInvoiceValue = items.reduce((sum, row) => {
    const invoiceValue = num(row["invoice_value"]);
    if (invoiceValue) return sum + invoiceValue;
    const amount = num(row["amount"]);
    if (amount) return sum + amount;
    return sum + num(row["quantity"]) * num(row["rate"]);
  }, 0);
  const totalAmount =
    totalInvoiceValue + amountFields.reduce((sum, f) => sum + num(header[f.key]), 0);



  // (Source API is fixed to Create_Gate_Service — no selector / handler needed.)

  const autoGenerateFromResponse = () => {
    if (!api) return;
    const hf: FieldDef[] = (api.responseHeaderFields ?? []).map((f) => ({
      ...f,
      showInForm: true,
    }));
    const itf: FieldDef[] = (api.responseItemFields ?? []).map((f) => ({
      ...f,
      showInForm: true,
    }));
    if (!hf.length && !itf.length) {
      toast.error("No response fields configured either. Open SAP Settings to add them.");
      return;
    }
    setDerivedHeaderFields(hf);
    setDerivedItemFields(itf);
    setHeader(initialHeader(hf));
    const displayFields = useLineItemSheet ? createDmrLineItemSheet(itf) : itf;
    setItems(displayFields.length ? [emptyRowFromFields(displayFields)] : []);
    toast.success(
      `Generated ${hf.length} header + ${itf.length} item field(s) from response schema`,
    );
  };

  // Auto-derive form fields on initial mount when the default-selected API
  // has no request fields configured but does have a response schema.
  useEffect(() => {
    if (!api) return;
    if (derivedHeaderFields !== null || derivedItemFields !== null) return;
    const hasReqHeader = (api.requestHeaderFields ?? []).some((f) => f.showInForm !== false && f.key);
    const hasReqItem = (api.requestItemFields ?? []).some((f) => f.showInForm !== false && f.key);
    const hasRespHeader = (api.responseHeaderFields?.length ?? 0) > 0;
    const hasRespItem = (api.responseItemFields?.length ?? 0) > 0;
    if (!hasReqHeader && hasRespHeader) {
      const hf = (api.responseHeaderFields ?? []).map((f) => ({ ...f, showInForm: true }));
      setDerivedHeaderFields(hf);
      setHeader(initialHeader(hf));
    }
    if (!hasReqItem && hasRespItem) {
      const itf = (api.responseItemFields ?? []).map((f) => ({ ...f, showInForm: true }));
      setDerivedItemFields(itf);
      setItems([emptyRowFromFields(useLineItemSheet ? createDmrLineItemSheet(itf) : itf)]);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [api?.name]);

  // Pre-fill from OCR Capture screen (passed via navigation state).
  const location = useLocation();
  const ocr = (location.state as {
    ocr?: {
      header: Row;
      items: Row[];
      confidence?: Record<string, number>;
      confidenceThreshold?: number;
      highlightLowConfidence?: boolean;
    };
  } | null)?.ocr;
  const invoiceToken = (location.state as { invoiceToken?: string } | null)?.invoiceToken;
  const attachment = useDmrAttachment(receiptType, invoiceToken);
  const [ocrApplied, setOcrApplied] = useState(false);
  const [ocrInvoiceItems, setOcrInvoiceItems] = useState<Row[]>([]);
  const [ocrInvoiceHeader, setOcrInvoiceHeader] = useState<Row>({});
  const poLookup = useSapPoLookup();
  const [ocrPoToFetch, setOcrPoToFetch] = useState<string>();
  const [lowConfidence, setLowConfidence] = useState<string[]>([]);
  const draftStore = useDmrDraft(true, receiptType);
  const [activeDraftId, setActiveDraftId] = useState<string>();
  const [preparing, setPreparing] = useState(false);
  useBrandLoading(preparing, `Processing ${receiptType}…`, 5);
  const submitLock = useRef(false);
  const formVersion = useRef("");
  formVersion.current = JSON.stringify([header, items]);
  const markReviewed = (key: string) => setLowConfidence((keys) => keys.filter((keyName) => keyName !== key));
  const invoiceReference = receiptInvoiceReference(ocrInvoiceHeader, ocrInvoiceItems);
  const unassignedInvoice = ocrApplied && poLookup.lines.length > 0
    && receiptInvoicePoTable(items, poLookup.lines, String(header.po_number ?? ""),
      (line) => mapPoLine(line as Row, itemFields)).unmatched.length > 0;
  const resolvedTotal = resolveInvoiceTotal(header, ocrApplied, totalInvoiceValue);
  const displayedInvoiceValue = resolvedTotal.base;
  const displayedTotalAmount = ocrApplied ? resolvedTotal.total : totalAmount;
  const lineComparison = completeInvoiceLines(ocrInvoiceItems);
  const totalDiffers = ocrApplied && displayedInvoiceValue !== undefined && lineComparison !== undefined && Math.abs(displayedInvoiceValue - lineComparison) > 0.01;
  useEffect(() => {
    if (!ocr || ocrApplied || !api) return;
    setOcrInvoiceHeader(ocr.header ?? {});
    setHeader((prev) => {
      const next = { ...prev };
      for (const [k, v] of Object.entries(dmrOcrHeader(ocr.header ?? {}, ocr.items ?? [], headerFields))) {
        if (v !== "" && v !== undefined && v !== null) next[k] = v;
      }
      next.__invoiceTotalCapture = capturedInvoiceValue(ocr.header ?? {}) ?? "";
      delete next.__invoiceTotalManual;
      return next;
    });
    if (ocr.items?.length) {
      setOcrInvoiceItems(dmrEntryItems(ocr.items));
      setItems(dmrEntryItems(ocr.items).map((row) => ({ ...emptyRowFromFields(itemFields), ...row })));
    }
    setLowConfidence(lowConfidenceKeys(
      ocr.confidence ?? {},
      ocr.confidenceThreshold ?? 0.7,
      ocr.highlightLowConfidence ?? true,
    ));
    setOcrApplied(true);
    const transferred = dmrOcrHeader(ocr.header ?? {}, ocr.items ?? [], headerFields);
    setOcrPoToFetch(String(transferred.po_number ?? "").trim() || undefined);
    // Drop OCR data from history so refresh/back never re-fills a later blank form.
    navigate(location.pathname, { replace: true, state: { receiptType, invoiceToken } });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ocr, api, ocrApplied, itemFields.length]);

  const {can, user} = useAuth();
  const registration = useReceiptRegistration(user?.id ?? '', receiptType);
  const canSave = can("dmr_create", "create");
  const { submit, loading, proxyConfigured } = useSapCreate(api ?? null);
  const invoiceCheck = useDmrInvoiceCheck(receiptType === "DMR", apis, header, headerFields);
  useEffect(() => {
    if (!ocrPoToFetch || !poLookup.ready || !proxyConfigured || attachment.pending) return;
    setOcrPoToFetch(undefined);
    if (String(header.po_number ?? "").trim() === ocrPoToFetch) void poLookup.lookup(ocrPoToFetch);
  }, [ocrPoToFetch, poLookup.ready, proxyConfigured, attachment.pending, header.po_number, poLookup.lookup]);
  // Changing workspace invalidates old PO results without clearing receipt values.
  const resetLookup = poLookup.reset;
  const lookupScopeKey = scopeKey(scope);
  useEffect(() => () => resetLookup(), [resetLookup, lookupScopeKey]);
  const dirty = (!!attachment.file || !!attachment.pending || receiptEntryDirty(header, items, initialHeader(headerFields), emptyRowFromFields(itemFields), itemFields.length > 0));
  useWorkspaceEdits(dirty, loading || preparing || attachment.busy || !!attachment.pending || !!registration.pending);
  useEffect(() => { reportState(dirty, loading || preparing || attachment.busy || !!attachment.pending || !!registration.pending); }, [dirty, loading, preparing, attachment.busy, attachment.pending, registration.pending, reportState]);

  const saveDraft = () => {
    if (!api || !draftStore.available || loading || preparing || registration.pending) return;
    try {
      const id = newUuid();
      const keys = new Set([...headerFields.map((field) => field.key), "__invoiceTotalCapture", "__invoiceTotalManual"]);
      const itemKeys = new Set([...configuredItemFields, ...itemFields]
        .filter((field) => !isCreateDmrLineNumberField(field.key))
        .map((field) => field.key));
      draftStore.save({ version: 1, id, apiName: api.name, savedAt: new Date().toISOString(),
        header: Object.fromEntries(Object.entries(header).filter(([key]) => keys.has(key))),
        items: items.map((row) => Object.fromEntries(Object.entries(row).filter(([key]) => ["po_item", "open_quantity"].includes(key) || itemKeys.has(key)))),
        lowConfidence, ocrApplied });
      setActiveDraftId(id);
      toast.success(`${receiptType} draft saved in this browser.`);
    } catch { toast.error("Draft could not be saved. Check that browser storage is available."); }
  };

  const resumeDraft = async () => {
    const draft = draftStore.draft;
    if (!draft || !api || loading || preparing) return;
    if (draft.apiName !== api.name) { toast.error("This draft belongs to a different Create DMR configuration."); return; }
    if ((dirty || ocrApplied) && !await confirmAction("Resume saved draft?", `Replace the unsaved entries on this screen with your saved ${receiptType} draft?`, "Resume Draft", "warning")) return;
    poLookup.reset();
    setHeader({ ...initialHeader(headerFields), ...dmrOcrHeader(draft.header, draft.items, headerFields) });
    setItems(draft.items.map((row) => ({ ...emptyRowFromFields(itemFields), ...row })));
    setOcrInvoiceItems([]);
    setOcrInvoiceHeader({});
    setLowConfidence(draft.lowConfidence);
    setOcrApplied(draft.ocrApplied);
    setActiveDraftId(draft.id);
    setAttempted(false);
    toast.success(`${receiptType} draft resumed.`);
  };

  const removeDraft = async () => {
    if (loading || preparing || !await confirmAction(`Delete saved ${receiptType} draft?`, "The entries currently on this screen will stay unchanged.", "Delete Draft", "danger")) return;
    try { draftStore.remove(); setActiveDraftId(undefined); toast.success(`Saved ${receiptType} draft deleted.`); }
    catch { toast.error("Draft could not be deleted. Browser storage is unavailable."); }
  };

  const validation = validateReceiptPo(header, items, poLookup.lines, String(header.po_number ?? ""), poLookup);

  // Fill Line Items (and Vendor/Plant in header) from the PO lines SAP returns.
  useEffect(() => {
    if (!poLookup.lines.length) return;
    if (getUserScope() && !rowInScope({ _items: poLookup.lines }, getUserScope())) {
      toast.error('The PO does not belong to the selected plant.');
      poLookup.reset();
      return;
    }
    const lines = poLookup.lines.map((l) => mapPoLine(l as Row, itemFields));
    setItems((current) => ocrApplied
      ? receiptInvoicePoTable(current, poLookup.lines, String(header.po_number ?? ""),
        (line) => mapPoLine(line as Row, itemFields)).rows
      : lines.map((r) => ({ ...emptyRowFromFields(itemFields), ...r })));
    setHeader((h) => {
      const next = { ...h };
      for (const f of headerFields) {
        const names = [f.key, ...(HEADER_ALIASES[normKey(f.key)] ?? [])];
        const values = poLookup.lines.map((line) => receiptReference(line, names));
        const unique = [...new Set(values.filter((value) => value !== undefined))];
        const v = unique.length === 1 && values.every((value) => value !== undefined) ? unique[0] : undefined;
        if (v === undefined || v === "") continue;
        // Plant always follows the PO; other fields only fill when empty.
        if (f.key.toLowerCase() === "plant" || isBlank(next[f.key])) next[f.key] = v;
      }
      return next;
    });
    toast.success(ocrApplied ? "Invoice lines retained; matching PO details updated" : `${lines.length} line item(s) filled from PO`);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [poLookup.lines]);
  const [attempted, setAttempted] = useState(false);
  const plantBlocked = !!scope && !rowInScope({ ...header, _scopeItems: items }, scope, plantKey);
  const receiptPlants = [...new Set([scopePlantValue(header, plantKey), ...items.map(item => scopePlantValue(item))].filter(Boolean))];
  const workspacePlants = selectedScopePlants(scope).map(plant => plant.code).join(', ') || 'none selected';
  const plantMessage = receiptPlants.length > 1
    ? `Header and line items have different plants (${receiptPlants.join(', ')}). Use one matching plant before saving.`
    : receiptPlants.length ? `Invoice plant: ${receiptPlants[0]}. Selected plant: ${workspacePlants}. Select the matching plant above.` : 'Receipt plant is missing. Select a Plant in the form.';

  const onSubmit = async () => {
    if (!canSave) { toast.error(`You do not have permission to save ${receiptType}.`); return; }
    if (!api || loading || poLookup.loading || submitLock.current || attachment.pending || attachment.busy || registration.pending) return;
    if (plantBlocked) {
      toast.error(`The ${receiptType} and its items must belong to the selected plant.`); return;
    }
    if (ocrApplied && (ocrInvoiceItems.length > 0 || (ocr?.items?.length ?? 0) > 0) && (poLookup.error || poLookup.loading || !poLookup.lines.length || unassignedInvoice)) {
      toast.error("Check the PO and assign a unique matching PO item to every invoice line before saving.");
      return;
    }
    if (resolvedTotal.missing) { toast.error("Add the missing Total Invoice Value using the edit icon before saving."); return; }
    const submittedVersion = formVersion.current;
    if (invoiceCheck.blocked) { await alertError(`${receiptType} not saved`, invoiceCheck.message || "Check the invoice number before saving."); return; }
    const failures = validation.filter((check) => check.state === "fail");
    if (failures.length) {
      await alertError(`${receiptType} not saved`, failures.map((check) => `${check.label}: ${check.detail}`).join(" — "));
      return;
    }
    // Validate required fields
    setAttempted(true);
    const receivedField = receiptType === "DMR" ? receivedDateField(headerFields) : undefined;
    if (receivedField && invalidReceivedDate(header[receivedField.key])) {
      toast.error(RECEIVED_DATE_ERROR);
      document.querySelector<HTMLElement>(`[data-dmr-field="${CSS.escape(receivedField.key)}"]`)?.focus();
      return;
    }
    const invalidQuantity = items.some((row) => invalidQuantityFields(row, itemFields).length > 0)
      || invalidQuantityFields(header, headerFields).length > 0;
    if (invalidQuantity) {
      toast.error("Enter a valid quantity of 0 or more.");
      setTimeout(() => {
        const first = document.querySelector<HTMLElement>('[data-dmr-field][aria-invalid="true"]');
        first?.scrollIntoView({ block: "center", inline: "center" });
        first?.focus();
      }, 50);
      return;
    }
    const missing = findMissingRequired(header, items, headerFields, itemFields);
    if (missing) {
      void alertError(`${receiptType} not saved`, missing);
      setTimeout(() => {
        const first = document.querySelector<HTMLElement>('[data-dmr-field][aria-invalid="true"]');
        first?.scrollIntoView({ block: "center", inline: "center" });
        first?.focus();
      }, 50);
      return;
    }
    submitLock.current = true;
    setPreparing(true);
    try {
    if (invoiceCheck.needsVerification && !await invoiceCheck.verify()) {
      toast.error("DMR was not saved. Review the invoice check or changed entries, then try again.");
      return;
    }
    if (formVersion.current !== submittedVersion) { toast.error("Entries changed during the invoice check. Review them and save again."); return; }
    const childKey = api.childKey ?? "_Item";
    // Send only the fields configured on the API, with the values typed on screen.
    const gate = isGateCreate(api.endpoint, childKey);
    // GateHeader uses verified SAP keys, including entered header values and totals.
    // Other APIs retain their configured request contract.
    if (!gate && ocrApplied && !["totalinvoicevalue", "totalamount"].every(name => headerFieldsRaw.some(field => normKey(field.key) === name && field.sendToSap !== false))) {
      toast.error("Configure writable Total Invoice Value and Total Amount fields for this Create DMR API before saving the captured total."); return;
    }
    const hasInvoiceAmounts = ocrApplied || amountFields.length > 0 || itemFields.some((field) => ["invoice_value", "amount", "rate"].includes(field.key));
    const body: Record<string, unknown> = gate
      ? buildGateCreatePayload(hasInvoiceAmounts ? { ...header, TotalInvoiceValue: displayedInvoiceValue ?? totalInvoiceValue, TotalAmount: displayedTotalAmount ?? totalAmount } : header, items, childKey)
      : pickConfigured(dmrHeaderDefaults(ocrApplied && displayedInvoiceValue !== undefined && displayedTotalAmount !== undefined ? configuredInvoiceTotals(header, headerFieldsRaw, displayedInvoiceValue, displayedTotalAmount) as Row : header, headerFieldsRaw, receiptType), headerFieldsRaw);
    if (!gate && itemFields.length) {
      body[childKey] = items.map((row) => pickConfigured(row, itemFields));
    }

    if (!proxyConfigured) {
      toast.error(
        "Middleware URL not set. Open SAP Settings → " +
          (api.name || "API") +
          " → API Details and set the Node.js Middleware URL.",
      );
      return;
    }

    if (!await confirmAction(`Save ${receiptType}?`, [
      { label: 'Receipt type', value: receiptType },
      { label: 'Checks', value: 'Current form checks passed. Save creates the receipt in SAP; discard clears the unsaved form without creating a receipt.' },
    ], `Save ${receiptType}`, 'success', 'Discard', false)) {
      await attachment.select(null);
      poLookup.reset();
      setHeader(initialHeader(headerFields));
      setItems(itemFields.length ? [emptyRowFromFields(itemFields)] : []);
      setOcrInvoiceItems([]);
      setOcrInvoiceHeader({});
      setOcrApplied(false);
      setAttempted(false);
      return;
    }
    if (formVersion.current !== submittedVersion) { await alertError(`${receiptType} not saved`, 'Entries changed during confirmation. Review them and save again.'); return; }
    let stagedInvoice;
    try { stagedInvoice = attachment.file ? await attachment.prepare() : null; }
    catch (e) { await alertError(`${receiptType} not saved`, e instanceof Error ? e.message : 'Invoice upload failed. Nothing was sent to SAP.'); return; }
    if (formVersion.current !== submittedVersion) { toast.error("Entries changed during upload. Review them and save again."); return; }
    const res = await submit(
      body,
      gate ? { headerFields: [], itemFields: [], childKey } : { headerFields: headerFieldsRaw, itemFields, childKey },
    );
    if (res.ok) {
      const d = (res.data as Record<string, unknown> | undefined) ?? {};
      const norm = (k: string) => k.toLowerCase().replace(/_/g, "");
      const want = norm(api.rowKey ?? "GateId");
      const idKey = Object.keys(d).find((k) => norm(k) === want) ?? Object.keys(d).find((k) => norm(k) === "gateid");
      const gateId = idKey ? String(d[idKey] ?? "") : "";
      // Lock SAP success before any bookkeeping; recovery can only register this identifier/type.
      const savedRegistration = registration.markSaved(gateId);
      const savedAttachment = stagedInvoice ? attachment.markSaved(stagedInvoice, gateId) : null;
      if (activeDraftId) {
        try { draftStore.remove(activeDraftId); }
        catch { toast.error(`${receiptType} was created, but its browser draft could not be removed. Do not save it to SAP again.`); }
      }
      if (!await registration.finish(savedRegistration)) {
        toast.warning(`${receiptType} saved in SAP; receipt registration pending. Retry registration only.`);
        return;
      }
      if (savedAttachment && !await attachment.finish(savedAttachment)) {
        toast.warning(`${receiptType} saved; attachment pending. Retry the attachment only.`);
        return;
      }
      await alertSuccess(`${receiptType} created`, idKey ? [{ label: "Gate ID", value: String(d[idKey] ?? "") }] : undefined);
      navigate("/dmr/sap-gate-entries");
    } else {
      const sapErr = (res.sapBody as { error?: { hint?: string; code?: string } } | undefined)
        ?.error;
      const hint = sapErr?.hint;
      const code = sapErr?.code;
      if (code === "sap_no_cookies") {
        toast.error("SAP did not issue session cookies", {
          description:
            "The middleware will auto-fallback to stateless Basic auth on the next call. Try Submit again. If it persists, ensure SAP_USER/SAP_PASSWORD are set in middleware/.env, or switch to SAP_AUTH_MODE=oauth_cc.",
          duration: 10000,
        });
      } else {
        void alertError("Create failed", [res.error ?? "Failed to create", hint].filter(Boolean).join(" — "));
      }
    }
    } finally { submitLock.current = false; setPreparing(false); }
  };

  const retryRegistration = async () => {
    const saved = registration.pending;
    if (!saved || !canSave || !await registration.retry()) return;
    if (attachment.pending && !await attachment.retry()) return;
    await alertSuccess(`${saved.receiptType} created`, [{ label: "Gate ID", value: saved.gateId }]);
    navigate("/dmr/sap-gate-entries");
  };

  return (
    <>
      <Link
        to="/dmr/sap-gate-entries"
        className="mb-3 inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground"
      >
        <ArrowLeft className="h-4 w-4" /> Back to DMR list
      </Link>
      <PageHeader
        title={`New ${receiptType} Entry`}
        actions={
          <div className="flex shrink-0 flex-nowrap items-center gap-2">
            <Button variant="success" size="sm" onClick={saveDraft}
              disabled={!api || !draftStore.available || loading || preparing || attachment.busy || !!attachment.pending || !!registration.pending}>
              <Save className="h-4 w-4" />
              Save Draft
            </Button>
            <Button
              size="sm"
              variant="success"
              onClick={onSubmit}
              disabled={!canSave || loading || preparing || poLookup.loading || !api || plantBlocked || invoiceCheck.blocked || attachment.busy || !!attachment.pending || !!registration.pending}
            >
              <Send className="h-4 w-4" />
              {loading ? "Submitting…" : attachment.busy ? "Uploading…" : preparing ? "Checking…" : `Save ${receiptType}`}
            </Button>
          </div>
        }
      />

      {api && !receiptPlants.length && !defaultPlant && <section aria-label="Manual entry plant" className="mb-4 rounded-md border bg-muted/30 p-4">
        <p className="text-sm">Select the plant you are entering this receipt for before continuing.</p>
        <Button type="button" variant="outline" size="sm" className="mt-3" onClick={focusWorkspacePlant}>Select Plant</Button>
      </section>}
      {api && plantBlocked && receiptPlants.length > 0 && <section aria-label="Plant validation" className="mb-4 rounded-md border border-destructive/40 bg-destructive/5 p-4">
        <MessageInfo summary={plantMessage}>
          <p>The extracted invoice and line items remain available below. Select the invoice's assigned plant in the top bar if you have access, or correct an incorrectly extracted Plant value. All line items must belong to the same plant. No receipt is sent to SAP until the plant check passes.</p>
        </MessageInfo>
        <Button type="button" variant="outline" size="sm" className="mt-3" onClick={focusWorkspacePlant}>Go to Plant selection</Button>
      </section>}
      {registration.pending && <section role="status" className="mb-4 border-b pb-4">
        <p className="font-semibold">{registration.pending.receiptType} saved in SAP; receipt registration pending{registration.pending.gateId ? ` — ${registration.pending.gateId}` : ""}</p>
        <MessageInfo summary="Receipt type registration is pending."><p>{registration.storageError || "The selected receipt type or creation history could not be confirmed. Retry registration only; do not save this receipt to SAP again. A conflicting saved type requires administrator review."}</p></MessageInfo>
        <Button type="button" variant="success" size="sm" className="mt-2" disabled={!canSave || registration.busy || preparing || !registration.pending.gateId} onClick={() => void retryRegistration()}><RefreshCw className="h-4 w-4" />{registration.busy ? "Registering…" : "Retry registration"}</Button>
      </section>}
      {attachment.pending && <section role="status" className="mb-4 border-b pb-4">
        <p className="font-semibold">{receiptType} saved; attachment pending{attachment.pending.gateId ? ` — ${attachment.pending.gateId}` : ""}</p>
        <div className="mt-1"><MessageInfo summary="Invoice attachment is pending."><p>{attachment.error || `Use Retry attachment to complete the invoice link. The ${receiptType} is already saved; do not create it again.`}</p></MessageInfo></div>
        <Button type="button" variant="success" size="sm" className="mt-2" disabled={attachment.busy || preparing || !attachment.pending.gateId || !!registration.pending} onClick={async () => { if (await attachment.retry()) navigate("/dmr/sap-gate-entries"); }}><RefreshCw className="h-4 w-4" />{attachment.busy ? "Saving attachment…" : "Retry attachment"}</Button>
      </section>}
      <DmrOcrFiles files={attachment.files ?? (attachment.file ? [attachment.file] : [])} error={attachment.pending ? "" : attachment.error} />
      {(draftStore.draft || draftStore.error) && <div className="mb-4 flex flex-wrap items-center gap-2 border-b pb-3">
        <p className="mr-auto text-sm text-muted-foreground">{draftStore.error || `Saved ${receiptType} draft`}</p>
        {draftStore.draft && <Button type="button" variant="outline" size="sm" disabled={loading || preparing} onClick={() => void resumeDraft()}>
          <FolderOpen className="h-4 w-4" />Resume Draft</Button>}
        <Button type="button" variant="outline" size="icon" title="Delete Draft" aria-label="Delete Draft" disabled={loading || preparing} onClick={() => void removeDraft()}>
          <Trash2 className="h-4 w-4" /></Button>
      </div>}
      {invoiceCheck.blocked && !invoiceCheck.checking && <div className="mb-3 flex items-center gap-2">
        <Button type="button" variant="outline" size="sm" disabled={preparing || loading} onClick={invoiceCheck.retry}>
          <RefreshCw className="h-4 w-4" />Recheck invoice</Button>
      </div>}

      <div role="radiogroup" aria-label="Receipt type" className="mb-5 grid grid-cols-1 gap-2 sm:grid-cols-3">
        {RECEIPT_TYPES.map((type) => (
          <Button key={type.id} type="button" role="radio" aria-checked={receiptType === type.id}
            variant={receiptType === type.id ? "default" : "outline"}
            disabled={loading || preparing || switching || !!registration.pending || !!attachment.pending} className="h-auto min-h-11 justify-start whitespace-normal px-3 py-2 text-left"
            onClick={() => void onSwitch(type.id)}>
            <span className="font-semibold">{type.id}</span><span className="text-xs">{type.name}</span>
          </Button>
        ))}
      </div>

      {ocrApplied && (
        <div className={`mb-5 rounded-xl border p-3 text-sm ${lowConfidence.length ? "border-warning/50 bg-warning/10" : "border-primary/30 bg-gradient-surface"}`}>
          {lowConfidence.length
            ? `${lowConfidence.length} OCR field${lowConfidence.length === 1 ? "" : "s"} need${lowConfidence.length === 1 ? "s" : ""} review. Highlighted values remain editable and do not block submission.`
            : "Fields were filled from the uploaded invoice. Please review before submitting."}
        </div>
      )}


      {!api ? (
        <div className="rounded-xl border bg-card p-8 text-center text-sm text-muted-foreground">
          Create DMR configuration is missing, inactive or ambiguous. Configure one active Create DMR POST API in SAP API Settings.
        </div>
      ) : (
        <div className="space-y-5">
          <div className="space-y-5">
            <Section title={`${receiptType === "DMR" ? api.name : receiptType} — Header`}>
              <div className="grid grid-cols-1 gap-5 lg:grid-cols-[minmax(0,1fr)_200px] xl:grid-cols-[minmax(0,1fr)_300px]">
                <div className="min-w-0 space-y-4">
                {formFields.rows.map((row, rowIndex) => (
                  <div key={rowIndex} data-dmr-row={rowIndex + 1} className={`grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4 ${rowIndex === 4 ? "sm:[&_label]:min-h-8" : ""}`}>
                    {row.map((field) => {
                      const pair = vehicleDateTimePair(field, row);
                      if (row.some((candidate) => vehicleDateTimePair(candidate, row)?.time.key === field.key)) return null;
                      return (
                      <div key={field.key} className={isRemarksField(field.key) ? `min-w-0 ${row.length > 2 ? "lg:col-span-2" : row.length > 1 ? "lg:col-span-3" : "sm:col-span-2 lg:col-span-4"}` : "min-w-0"}>
                        {pair ? (
                          <DmrVehicleDateTimeField pair={pair} date={header[pair.date.key]} time={header[pair.time.key]}
                            attempted={attempted} lowConfidence={lowConfidence.includes(pair.date.key) || lowConfidence.includes(pair.time.key)}
                            onChange={(value) => {
                              markReviewed(pair.date.key);
                              markReviewed(pair.time.key);
                              setHeader((current) => updateVehicleDateTime(current, pair.date.key, pair.time.key, value) as Row);
                            }} />
                        ) : <>
                        {field.key === "po_number" ? (
                          <>
                            <label htmlFor="dmr-po-obd" className="mb-1 block text-xs font-medium text-muted-foreground">PO / OBD Number</label>
                            <div className="grid min-w-0 grid-cols-4 items-center gap-1">
                              <input id="dmr-po-obd" aria-label="PO Number"
                                type="text" className={`col-span-3 h-9 min-w-0 w-full border-b bg-background px-2 text-sm text-foreground outline-none ${lowConfidence.includes("po_number") ? "border-warning bg-warning/10" : ""}`}
                                data-low-confidence={lowConfidence.includes("po_number") || undefined}
                                value={String(header[PO_NUMBER_FIELD.key] ?? "")}
                                onChange={(event) => {
                                  setOcrPoToFetch(undefined);
                                  poLookup.reset();
                                  markReviewed(PO_NUMBER_FIELD.key);
                                  setHeader((current) => ({ ...current, [PO_NUMBER_FIELD.key]: event.target.value }));
                                }}
                                onKeyDown={(event) => {
                                  if (event.key !== "Enter") return;
                                  event.preventDefault();
                                  if (!poLookup.loading) void poLookup.lookup(String(header.po_number ?? ""));

                                }} />
                              <Button type="button" size="sm" variant="outline" className="h-9 min-w-0 w-full px-0 text-[11px]"
                                disabled={poLookup.loading}
                                onClick={() => void poLookup.lookup(String(header.po_number ?? ""))}>
                                {poLookup.loading
                                  ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : "Enter"}
                              </Button>
                            </div>
                            {lowConfidence.includes("po_number") && <p className="mt-1 text-[11px] font-medium text-warning">Low OCR confidence — review this value.</p>}
                            {poLookup.loading && <p role="status" className="mt-1 text-xs text-muted-foreground">Fetching PO details…</p>}
                            {!poLookup.loading && poLookup.notFound && <p role="alert" className="mt-1 text-xs text-destructive">PO Number not found</p>}
                            {!poLookup.loading && poLookup.error && <p role="alert" className="mt-1 text-xs text-destructive">{poLookup.error}</p>}
                          </>
                        ) : (
                          <Field label={`${field.label}${field.required ? " *" : ""}`}>
                            <FieldInput field={field} fieldError={field.key === invoiceCheck.invoiceKey && invoiceCheck.invalid ? invoiceCheck.message : undefined}
                              fieldStatus={field.key === invoiceCheck.invoiceKey && invoiceCheck.checking ? invoiceCheck.message : undefined}
                              restrictReceivedDate={receiptType === "DMR" && receivedDateField(headerFields)?.key === field.key} attempted={attempted} lowConfidence={lowConfidence.includes(field.key)}
                              value={header[field.key]} onChange={(value) => {
                                markReviewed(field.key);
                                setHeader((current) => ({ ...current, [field.key]: value }));
                              }} />
                          </Field>
                        )}
                        </>}
                      </div>
                    ); })}
                  </div>
                ))}
                {formFields.extras.length > 0 && <Grid>
                  {formFields.extras.filter((field) => field.showInForm !== false).map((field) => (
                    <Field key={field.key} label={`${field.label || field.key}${field.required ? " *" : ""}`}>
                      <FieldInput field={field} fieldError={field.key === invoiceCheck.invoiceKey && invoiceCheck.invalid ? invoiceCheck.message : undefined}
                        fieldStatus={field.key === invoiceCheck.invoiceKey && invoiceCheck.checking ? invoiceCheck.message : undefined}
                        restrictReceivedDate={receiptType === "DMR" && receivedDateField(headerFields)?.key === field.key} attempted={attempted} lowConfidence={lowConfidence.includes(field.key)}
                        value={header[field.key]} onChange={(value) => {
                          markReviewed(field.key);
                          setHeader((current) => ({ ...current, [field.key]: value }));
                        }} />
                    </Field>
                  ))}
                </Grid>}
                </div>
                {(amountFields.length > 0 || ocrApplied) && (
                  <div data-dmr-totals className="min-w-0 space-y-3">
                    {ocrApplied ? <InvoiceTotalField value={displayedInvoiceValue} allowManual={resolvedTotal.captured === undefined}
                      disabled={loading || preparing} lowConfidence={lowConfidence.some(key => normKey(key) === "totalinvoicevalue")}
                      onCommit={value => setHeader(current => ({ ...current, __invoiceTotalManual: value }))} />
                      : <AmountBox label="Total Invoice Value" value={inr(totalInvoiceValue)} readOnly />}
                    {totalDiffers && <p role="status" className="text-xs text-warning">Captured invoice base value differs from the complete invoice line total. Check the invoice before saving.</p>}
                    {ocrApplied && invoiceReference.payableValue !== undefined && displayedTotalAmount !== undefined && Math.abs(invoiceReference.payableValue - displayedTotalAmount) > 0.01 && <p role="status" className="text-xs text-warning">Invoice payable reference: {invoiceAmount(invoiceReference.payableValue)}. Review taxes and charges; the saved Total Amount follows the invoice base value plus these charges.</p>}
                    {amountFields.map((f) => (
                      <AmountBox
                        key={f.key}
                        label={f.label || f.key}
                        input={
                          <input
                            type="number"
                            step="any"
                            className={`h-9 w-full rounded-md border-b bg-background px-2.5 text-right font-mono text-sm outline-none focus:shadow-glow ${lowConfidence.includes(f.key) ? "border-warning bg-warning/10" : ""}`}
                            data-low-confidence={lowConfidence.includes(f.key) || undefined}
                            value={String(header[f.key] ?? 0)}
                            onChange={(e) => {
                              markReviewed(f.key);
                              setHeader((h) => ({ ...h, [f.key]: coerce(e.target.value, "number") }));
                            }}
                          />
                        }
                      />
                    ))}
                    <AmountBox label="Total Amount" value={displayedTotalAmount === undefined ? "—" : ocrApplied ? invoiceAmount(displayedTotalAmount) : inr(displayedTotalAmount)} readOnly emphasis />
                  </div>
                )}
              </div>
            </Section>

            {itemFields.length === 0 && <MessageInfo destructive={false} summary="Line item fields are not configured."><p>Configure the Create DMR request item fields or response item schema in SAP API Settings. No SAP fields or values will be invented.</p></MessageInfo>}
            {itemFields.length > 0 && (
              <Section title="Line Items (_Item)">
                {ocrApplied && poLookup.lines.length > 0 && (
                  <div className="mb-3 rounded-md border bg-muted/30 p-3 text-sm">
                    <p>{items.length} invoice lines displayed; matching details checked against {poLookup.lines.length} PO items. Unrelated PO items are not added.</p>
                    {unassignedInvoice && <p className="mt-1 text-destructive">Some invoice lines need a unique PO match. Review Material and PO Item before saving.</p>}
                    <p className="mt-2 font-medium">Original OCR invoice value: {invoiceReference.invoiceValue === undefined ? "Not extracted" : inr(invoiceReference.invoiceValue)}</p>
                    {invoiceReference.payableValue !== undefined && <p>Original OCR payable value: {inr(invoiceReference.payableValue)}</p>}
                    {invoiceReference.invoiceValue === undefined && <p className="mt-1 text-muted-foreground">Review the invoice and enter its item amounts. Tax alone is not the invoice value.</p>}
                    {ocrInvoiceItems.length > 0 && (
                      <details className="mt-2">
                        <summary className="cursor-pointer font-medium">Original OCR invoice lines (reference only)</summary>
                        <p className="mt-2 text-muted-foreground">These original values are retained for review, not submitted separately to SAP.</p>
                        {ocrInvoiceItems.map((row, index) => (
                          <div key={index} className="mt-2 border-t pt-2">
                            <span className="font-medium">Invoice line {index + 1}: </span>
                            {Object.entries(row).filter(([, value]) => value !== null && value !== undefined && String(value).trim() !== "").map(([key, value]) => (
                              <span key={key} className="mr-3 inline-block">{itemFields.find(field => field.key === key)?.label || key}: {String(value)}</span>
                            ))}
                          </div>
                        ))}
                      </details>
                    )}
                  </div>
                )}
                <div className="max-h-[min(60dvh,42rem)] overflow-auto">
                  <table className="w-full text-sm">
                    <thead className="sticky top-0 z-10 bg-background">
                      <tr className="border-b text-left text-xs uppercase tracking-wider text-muted-foreground">
                        {itemFields.map((f) => (
                          <th
                            key={f.key}
                            style={{ minWidth: itemColWidth(f) }}
                            className={`whitespace-nowrap py-2 pr-2 font-medium ${f.align === "right" ? "text-right" : ""}`}
                          >
                            {f.label || f.key}
                            {f.required ? " *" : ""}
                          </th>
                        ))}
                        <th className="py-2 w-8" />
                      </tr>
                    </thead>
                    <tbody>
                      {items.map((row, idx) => (
                        <tr key={idx} className="border-b last:border-0">
                          {itemFields.map((f) => (
                            <td key={f.key} className="py-1.5 pr-2" style={{ minWidth: itemColWidth(f) }}>
                              {isCreateDmrLineNumberField(f.key) ? (
                                <span className="block px-2.5 text-right font-mono text-sm" aria-label={`SI.No ${idx + 1}`}>{idx + 1}</span>
                              ) : (
                                <FieldInput
                                  field={f}
                                  attempted={attempted}
                                  lowConfidence={lowConfidence.includes(f.key)}
                                  compact
                                  value={row[f.key] as string | number | boolean}
                                  onChange={(v) => {
                                    markReviewed(f.key);
                                    setItems((arr) =>
                                      arr.map((r, i) => (i === idx ? { ...r, [f.key]: v } : r)),
                                    );
                                  }}
                                />
                              )}
                            </td>
                          ))}
                          <td className="py-1.5">
                            <Button
                              variant="ghost"
                              size="icon"
                              className="h-7 w-7 text-destructive"
                              onClick={() =>
                                setItems((arr) => (arr.length > 1 ? arr.filter((_, i) => i !== idx) : arr))
                              }
                              aria-label="Remove line"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </Button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
                <Button
                  variant="outline"
                  size="sm"
                  className="mt-3 gap-1.5"
                  onClick={() => setItems((a) => [...a, emptyRowFromFields(itemFields)])}
                >
                  <Plus className="h-3.5 w-3.5" /> Add line
                </Button>
              </Section>
            )}
          </div>

        </div>
      )}
    </>
  );
}

function itemColWidth(f: FieldDef): number {
  if (isCreateDmrLineNumberField(f.key)) return 64;
  if (isRemarksField(f.key)) return 160;
  if (/desc|name|text|remark/i.test(f.key)) return 260;
  if (f.type === "number") return 120;
  if (f.type === "date" || f.type === "time") return 140;
  return 160;
}

function FieldInput({
  field,
  value,
  onChange,
  compact,
  attempted = false,
  lowConfidence = false,
  restrictReceivedDate = false,
  fieldError,
  fieldStatus,
}: {
  field: FieldDef;
  value: string | number | boolean | undefined;
  onChange: (v: string | number | boolean) => void;
  compact?: boolean;
  attempted?: boolean;
  lowConfidence?: boolean;
  restrictReceivedDate?: boolean;
  fieldError?: string;
  fieldStatus?: string;
}) {
  const workspace = useUserScope();
  const base = `${compact ? "h-8" : "h-9"} min-w-0 w-full rounded-md border-b bg-background px-2.5 text-sm outline-none`;
  const v = value ?? (field.type === "number" ? 0 : field.type === "boolean" ? false : "");
  const quantity = isQuantityField(field.key);
  const quantityInvalid = quantity && attempted && String(v).trim() !== "" && !isValidQuantity(v);
  const receivedInvalid = restrictReceivedDate && invalidReceivedDate(v);
  const invalid = missingRequired(v, Boolean(field.required), attempted) || quantityInvalid || receivedInvalid || Boolean(fieldError);
  const errorId = useId();
  const confidenceId = useId();
  const describedBy = [invalid ? errorId : "", lowConfidence ? confidenceId : ""].filter(Boolean).join(" ") || undefined;
  const error = invalid ? <p id={errorId} role="alert" className="mt-1 text-xs text-destructive">{fieldError || (receivedInvalid ? RECEIVED_DATE_ERROR : quantityInvalid ? "Enter a quantity of 0 or more." : `${field.label || field.key} is required.`)}</p> : null;
  const confidenceWarning = lowConfidence
    ? <p id={confidenceId} className="mt-1 whitespace-normal text-[11px] font-medium text-warning">Low OCR confidence — review this value.</p>
    : null;
  const confidenceClass = lowConfidence ? "border-warning bg-warning/10" : "";

  if (workspace && (['plant', 'plantcode'].includes(normKey(field.key)) || normKey(field.label) === 'plant')) {
    const selected = String(v);
    const wrong = !!selected && !scopeHasPlant(workspace, selected);
    const plantError = wrong ? "Select the matching plant above." : undefined;
    return <><Select value={selected} onValueChange={onChange} disabled={!selectedScopePlants(workspace).length}>
      <SelectTrigger data-dmr-field={field.key} aria-label={field.label || field.key} aria-invalid={invalid || wrong} aria-describedby={wrong ? errorId : describedBy} className={base}><SelectValue placeholder="Select plant" /></SelectTrigger>
      <SelectContent>{wrong && <SelectItem value={selected} disabled>{selected} — outside selected plant</SelectItem>}{selectedScopePlants(workspace).map(p => <SelectItem key={p.id} value={p.code}>{workspacePlantLabel(p)}</SelectItem>)}</SelectContent>
    </Select>{wrong && <p id={errorId} role="alert" className="mt-1 text-xs text-destructive">{plantError}</p>}{!wrong && error}</>;
  }
  if (restrictReceivedDate) {
    return <><DmrReceivedDateField value={v} onChange={onChange} fieldKey={field.key}
      invalid={invalid} describedBy={describedBy} lowConfidence={lowConfidence}
      className={`${base} ${confidenceClass}`} />{error}{confidenceWarning}</>;
  }

  if (isTransportModeField(field.key)) {
    const selected = String(v);
    const legacyValue = selected !== "" && !TRANSPORT_MODES.some((mode) => mode === selected);
    return <><Select value={selected} onValueChange={onChange}>
      <SelectTrigger
        data-dmr-field={field.key}
        data-filled={selected !== ""}
        data-low-confidence={lowConfidence || undefined}
        aria-label={field.label || field.key}
        aria-invalid={invalid}
        aria-describedby={describedBy}
        className={`${base} ${confidenceClass}`}
      ><SelectValue placeholder="Select the mode" /></SelectTrigger>
      <SelectContent>
        {legacyValue && <SelectItem value={selected} disabled>{selected}</SelectItem>}
        {TRANSPORT_MODES.map((mode) => <SelectItem key={mode} value={mode}>{mode}</SelectItem>)}
      </SelectContent>
    </Select>{error}{confidenceWarning}</>;
  }

  if (isRemarksField(field.key) && !compact) {
    return <><Textarea data-dmr-field={field.key} aria-label={field.label || field.key}
      aria-invalid={invalid} aria-describedby={describedBy} value={String(v)}
      onChange={(event) => onChange(event.target.value)} rows={3}
      className={`min-w-0 w-full text-sm ${confidenceClass}`} />{error}{confidenceWarning}</>;
  }

  if (quantity) {
    return <><QuantityInput
      data-dmr-field={field.key}
      data-low-confidence={lowConfidence || undefined}
      aria-label={field.label || field.key}
      aria-invalid={invalid}
      aria-describedby={describedBy}
      className={`${base} ${confidenceClass} ${field.align === "right" ? "text-right font-mono" : ""}`}
      value={String(v)}
      onValueChange={onChange}
    />{error}{confidenceWarning}</>;
  }

  if (field.type === "boolean") {
    return (
      <><select
        data-dmr-field={field.key}
        data-low-confidence={lowConfidence || undefined}
        aria-label={field.label || field.key}
        aria-invalid={invalid}
        aria-describedby={describedBy}
        className={`${base} ${confidenceClass}`}
        value={String(v)}
        onChange={(e) => onChange(e.target.value === "true")}
      >
        <option value="false">No</option>
        <option value="true">Yes</option>
      </select>{error}{confidenceWarning}</>
    );
  }
  const inputType =
    field.type === "date" ? "date" : field.type === "time" ? "time" : field.type === "number" ? "number" : "text";
  return (
    <><input
      data-dmr-field={field.key}
      data-low-confidence={lowConfidence || undefined}
      aria-label={field.label || field.key}
      aria-invalid={invalid}
      aria-describedby={describedBy}
      type={inputType}
      className={`${base} ${confidenceClass} ${field.align === "right" ? "text-right font-mono" : ""}`}
      value={String(v)}
      step={field.type === "number" ? "any" : undefined}
      onChange={(e) => onChange(coerce(e.target.value, field.type))}
    />{error}{fieldStatus && <p role="status" className="mt-1 text-xs text-muted-foreground">{fieldStatus}</p>}{confidenceWarning}</>
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="portal-card rounded-lg border bg-card p-5 shadow-card">
      <h3 className="portal-header-title font-display text-sm font-semibold">
        {title}
      </h3>
      {children}
    </div>
  );
}

function Grid({ children }: { children: React.ReactNode }) {
  return <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">{children}</div>;
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div>
      <label className="mb-1 block text-xs font-medium text-muted-foreground">{label}</label>
      {children}
    </div>
  );
}

function AmountBox({
  label,
  value,
  input,
  readOnly,
  emphasis,
}: {
  label: string;
  value?: string;
  input?: React.ReactNode;
  readOnly?: boolean;
  emphasis?: boolean;
}) {
  return (
    <div
      className={`rounded-lg border p-3 ${emphasis ? "border-primary/40 bg-primary/5" : "bg-card"}`}
    >
      <div
        className={`mb-1 text-xs ${emphasis ? "font-semibold text-foreground" : "font-medium text-muted-foreground"}`}
      >
        {label}
      </div>
      {readOnly ? (
        <div
          className={`text-right font-mono ${emphasis ? "text-xl font-bold text-primary" : "text-base font-semibold text-foreground"}`}
        >
          {value}
        </div>
      ) : (
        input
      )}
    </div>
  );
}
