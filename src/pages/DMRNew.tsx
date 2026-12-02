import { buildGateCreatePayload, isGateCreate } from "@/lib/gateCreatePayload";
import { useEffect, useId, useMemo, useState } from "react";
import { alertError, alertSuccess } from "@/lib/alerts";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { PageHeader } from "@/components/PageHeader";
import { Button } from "@/components/ui/button";
import { ArrowLeft, Save, Send, Plus, Trash2, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { useSapApis, GATE_AMOUNT_KEYS, type FieldDef, type SapApi } from "@/lib/sapApisStore";
import { useSapCreate } from "@/hooks/useSapCreate";
import { useSapPoLookup } from "@/hooks/useSapPoLookup";
import { useSapObdLookup } from "@/hooks/useSapObdLookup";
import { OBD_LINE_FIELDS } from "@/lib/sapApisStore";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { inr } from "@/lib/format";
import { missingRequired } from "@/lib/fieldState";
import { lowConfidenceKeys } from "@/lib/llmSettings";
import { QuantityInput } from "@/components/ui/quantity-input";
import { invalidQuantityFields, isQuantityField, isValidQuantity } from "@/lib/quantity";





type Row = Record<string, string | number | boolean>;

function emptyRowFromFields(fields: FieldDef[]): Row {
  const row: Row = {};
  for (const f of fields) {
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

const OBD_FIELD: FieldDef = {
  key: "obd_number",
  label: "OBD",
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
  [OBD_FIELD.key]: "",
};

function coerce(v: string, type: FieldDef["type"]): string | number | boolean {
  if (type === "number") return v === "" ? 0 : Number(v);
  if (type === "boolean") return v === "true";
  return v;
}

export default function DMRNew() {
  const navigate = useNavigate();
  const apis = useSapApis();
  // New DMR is always Create_Gate_Service. No dropdown.
  // Fallback to any gate-shaped API if Create_Gate_Service isn't configured yet.
  const selectedName = useMemo(() => {
    const dmr = apis.find((a) => /^\s*create[_ ]?dmr\s*$/i.test(a.name));
    if (dmr) return dmr.name;
    const cgs = apis.find((a) => /create[_ ]?gate[_ ]?service/i.test(a.name));
    if (cgs) return cgs.name;
    const gate = apis.find((a) => /gate/i.test(a.name));
    return gate?.name ?? "";
  }, [apis]);

  const api: SapApi | undefined = useMemo(
    () => apis.find((a) => a.name === selectedName),
    [apis, selectedName],
  );

  // If request fields are missing, allow user to derive them from response fields (in-memory only).
  const [derivedHeaderFields, setDerivedHeaderFields] = useState<FieldDef[] | null>(null);
  const [derivedItemFields, setDerivedItemFields] = useState<FieldDef[] | null>(null);

  const headerFieldsRaw = (
    derivedHeaderFields ??
    api?.requestHeaderFields ??
    []
  ).filter((f) => f.showInForm !== false && f.key);
  const itemFieldsRaw = (
    derivedItemFields ??
    api?.requestItemFields ??
    []
  ).filter((f) => f.showInForm !== false && f.key);
  // Show every configured field exactly as set up on the API (no hiding).
  const headerFields = headerFieldsRaw;
  const itemFields = itemFieldsRaw;

  const [header, setHeader] = useState<Row>(() => ({
    ...emptyRowFromFields(headerFields),
    ...PO_DEFAULTS,
  }));
  const [items, setItems] = useState<Row[]>(() =>
    itemFields.length ? [emptyRowFromFields(itemFields)] : [],
  );

  const amountKeys = new Set<string>(GATE_AMOUNT_KEYS as readonly string[]);
  const plantField = headerFields.find((f) => normKey(f.key) === "plant");
  const poBoxKeys = new Set([PO_NUMBER_FIELD.key, OBD_FIELD.key]);
  const gridFields = headerFields.filter(
    (f) => !amountKeys.has(f.key) && f !== plantField && !poBoxKeys.has(f.key),
  );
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
    setHeader({ ...emptyRowFromFields(hf), ...PO_DEFAULTS });
    setItems(itf.length ? [emptyRowFromFields(itf)] : []);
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
      setHeader({ ...emptyRowFromFields(hf), ...PO_DEFAULTS });
    }
    if (!hasReqItem && hasRespItem) {
      const itf = (api.responseItemFields ?? []).map((f) => ({ ...f, showInForm: true }));
      setDerivedItemFields(itf);
      setItems([emptyRowFromFields(itf)]);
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
  const [ocrApplied, setOcrApplied] = useState(false);
  const [lowConfidence, setLowConfidence] = useState<string[]>([]);
  const markReviewed = (key: string) => setLowConfidence((keys) => keys.filter((keyName) => keyName !== key));
  useEffect(() => {
    if (!ocr || ocrApplied || !api) return;
    setHeader((prev) => {
      const next = { ...prev };
      for (const [k, v] of Object.entries(ocr.header ?? {})) {
        if (v !== "" && v !== undefined && v !== null) next[k] = v;
      }
      return next;
    });
    if (ocr.items?.length) {
      setItems(ocr.items.map((row) => ({ ...emptyRowFromFields(itemFields), ...row })));
    }
    setLowConfidence(lowConfidenceKeys(
      ocr.confidence ?? {},
      ocr.confidenceThreshold ?? 0.7,
      ocr.highlightLowConfidence ?? true,
    ));
    setOcrApplied(true);
    // Drop OCR data from history so refresh/back never re-fills a later blank form.
    navigate(location.pathname, { replace: true, state: null });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ocr, api, ocrApplied, itemFields.length]);

  const { submit, loading, proxyConfigured } = useSapCreate(api ?? null);
  const poLookup = useSapPoLookup();
  const obdLookup = useSapObdLookup();

  // Fill Line Items (and Vendor/Plant in header) from the PO lines SAP returns.
  useEffect(() => {
    if (!poLookup.lines.length) return;
    const lines = poLookup.lines.map((l) => mapPoLine(l as Row, itemFields));
    setItems(lines.map((r) => ({ ...emptyRowFromFields(itemFields), ...r })));
    const first = poLookup.lines[0] as Row;
    setHeader((h) => {
      const next = { ...h };
      for (const f of headerFields) {
        const v = lookupAlias(first, f.key, HEADER_ALIASES);
        if (v === undefined || v === "") continue;
        // Plant always follows the PO; other fields only fill when empty.
        if (f.key.toLowerCase() === "plant" || next[f.key] === "" || next[f.key] === undefined) next[f.key] = v;
      }
      return next;
    });
    toast.success(`${lines.length} line item(s) filled from PO`);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [poLookup.lines]);
  const [obdOpen, setObdOpen] = useState(false);
  const [attempted, setAttempted] = useState(false);

  const runObdLookup = async () => {
    setObdOpen(true);
    await obdLookup.lookup(String(header[OBD_FIELD.key] ?? ""));
  };


  const onSubmit = async () => {
    if (!api) return;
    // Validate required fields
    setAttempted(true);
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
      toast.error(missing);
      setTimeout(() => {
        const first = document.querySelector<HTMLElement>('[data-dmr-field][aria-invalid="true"]');
        first?.scrollIntoView({ block: "center", inline: "center" });
        first?.focus();
      }, 50);
      return;
    }
    const childKey = api.childKey ?? "_Item";
    // Send only the fields configured on the API, with the values typed on screen.
    const gate = isGateCreate(api.endpoint, childKey);
    // GateHeader create: send exactly the Postman-proven body. Other APIs: configured fields.
    const body: Record<string, unknown> = gate
      ? buildGateCreatePayload(header, items, childKey)
      : pickConfigured(header, headerFieldsRaw);
    if (!gate && itemFieldsRaw.length) {
      body[childKey] = items.map((row) => pickConfigured(row, itemFieldsRaw));
    }

    if (!proxyConfigured) {
      toast.error(
        "Middleware URL not set. Open SAP Settings → " +
          (api.name || "API") +
          " → API Details and set the Node.js Middleware URL.",
      );
      return;
    }

    const res = await submit(
      body,
      gate ? { headerFields: [], itemFields: [], childKey } : { headerFields: headerFieldsRaw, itemFields: itemFieldsRaw, childKey },
    );
    if (res.ok) {
      const d = (res.data as Record<string, unknown> | undefined) ?? {};
      const norm = (k: string) => k.toLowerCase().replace(/_/g, "");
      const want = norm(api.rowKey ?? "GateId");
      const idKey = Object.keys(d).find((k) => norm(k) === want) ?? Object.keys(d).find((k) => norm(k) === "gateid");
      await alertSuccess("DMR created", idKey ? [{ label: "Gate ID", value: String(d[idKey] ?? "") }] : undefined);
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
        title="New DMR Entry"
        description="Capture a daily material receipt — fields are driven by the selected SAP API configuration."
        actions={
          <div className="flex shrink-0 flex-nowrap items-center gap-2">
            <Button variant="success" size="sm">
              <Save className="h-4 w-4" />
              Save Draft
            </Button>
            <Button
              size="sm"
              variant="success"
              onClick={onSubmit}
              disabled={loading || !api}
            >
              <Send className="h-4 w-4" />
              {loading ? "Submitting…" : "Submit to SAP"}
            </Button>
          </div>
        }
      />

      {ocrApplied && (
        <div className={`mb-5 rounded-xl border p-3 text-sm ${lowConfidence.length ? "border-warning/50 bg-warning/10" : "border-primary/30 bg-gradient-surface"}`}>
          {lowConfidence.length
            ? `${lowConfidence.length} OCR field${lowConfidence.length === 1 ? "" : "s"} need${lowConfidence.length === 1 ? "s" : ""} review. Highlighted values remain editable and do not block submission.`
            : "Fields were filled from the uploaded invoice. Please review before submitting."}
        </div>
      )}


      {!api ? (
        <div className="rounded-xl border bg-card p-8 text-center text-sm text-muted-foreground">
          No SAP API selected.
        </div>
      ) : (
        <div className="space-y-5">
          <div className="space-y-5">
            <Section title={`${api.name} — Header`}>
              <div className="grid grid-cols-1 gap-5 lg:grid-cols-[minmax(0,1fr)_300px]">
                <div className="space-y-4">
                  {plantField && (
                    <div className="max-w-xs">
                      <label className="mb-1 block text-xs font-medium text-muted-foreground">
                        {plantField.label || "Plant"}
                        {plantField.required ? " *" : ""}
                      </label>
                        <FieldInput
                          field={plantField}
                          attempted={attempted}
                          lowConfidence={lowConfidence.includes(plantField.key)}
                          value={header["plant"] as string}
                          onChange={(v) => { markReviewed(plantField.key); setHeader((h) => ({ ...h, plant: v })); }}
                        />
                    </div>
                  )}
                  <Grid>
                    {gridFields.map((f) => (
                      <Field key={f.key} label={`${f.label || f.key}${f.required ? " *" : ""}`}>

                      <FieldInput
                        field={f}
                        attempted={attempted}
                        lowConfidence={lowConfidence.includes(f.key)}
                        value={header[f.key] as string | number | boolean}
                        onChange={(v) => { markReviewed(f.key); setHeader((h) => ({ ...h, [f.key]: v })); }}
                      />
                    </Field>
                  ))}
                  {headerFields.length === 0 && (
                    <div className="col-span-full rounded-lg border-2 border-dashed p-4 text-center text-xs text-muted-foreground">
                      <div>No request header fields configured for <strong>{api.name}</strong>.</div>
                      <div className="mt-2 flex flex-wrap justify-center gap-2">
                        <Button size="sm" variant="outline" onClick={autoGenerateFromResponse}>
                          Auto-generate from response schema
                        </Button>
                        <Button size="sm" variant="ghost" asChild>
                          <Link to={`/sap/settings/${encodeURIComponent(api.name)}`}>
                            Open SAP Settings →
                          </Link>
                        </Button>
                      </div>
                    </div>
                  )}
                  </Grid>
                </div>


                {amountFields.length > 0 && (
                  <div className="space-y-3">
                    <AmountBox label="Total Invoice Value" value={inr(totalInvoiceValue)} readOnly />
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
                    <AmountBox label="Total Amount" value={inr(totalAmount)} readOnly emphasis />
                  </div>
                )}
              </div>
            </Section>

            <Section title="Purchase Order Details">
              <Grid>
                <Field label={PO_NUMBER_FIELD.label}>
                  <div className="flex items-center gap-2">
                    <div className="min-w-0 flex-1">
                      <input
                        type="text"
                        className="h-9 w-full rounded-md border bg-background px-2.5 text-sm outline-none focus:shadow-glow"
                        value={String(header[PO_NUMBER_FIELD.key] ?? "")}
                        onChange={(e) => {
                          poLookup.reset();
                          setHeader((h) => ({ ...h, [PO_NUMBER_FIELD.key]: e.target.value }));
                        }}
                        onKeyDown={(e) => {
                          if (e.key === "Enter") {
                            e.preventDefault();
                            void poLookup.lookup(String(header[PO_NUMBER_FIELD.key] ?? ""));
                          }
                        }}
                      />
                    </div>
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      className="h-9 shrink-0 px-3"
                      disabled={poLookup.loading}
                      onClick={() =>
                        void poLookup.lookup(String(header[PO_NUMBER_FIELD.key] ?? ""))
                      }
                    >
                      {poLookup.loading ? (
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      ) : (
                        "Enter"
                      )}
                    </Button>
                  </div>
                </Field>
                <Field label={OBD_FIELD.label}>
                  <div className="flex items-center gap-2">
                    <div className="min-w-0 flex-1">
                      <input
                        type="text"
                        className="h-9 w-full rounded-md border bg-background px-2.5 text-sm outline-none focus:shadow-glow"
                        value={String(header[OBD_FIELD.key] ?? "")}
                        onChange={(e) => {
                          obdLookup.reset();
                          setHeader((h) => ({ ...h, [OBD_FIELD.key]: e.target.value }));
                        }}
                        onKeyDown={(e) => {
                          if (e.key === "Enter") {
                            e.preventDefault();
                            void runObdLookup();
                          }
                        }}
                      />
                    </div>
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      className="h-9 shrink-0 px-3"
                      disabled={obdLookup.loading}
                      onClick={() => void runObdLookup()}
                    >
                      {obdLookup.loading ? (
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      ) : (
                        "Enter"
                      )}
                    </Button>
                  </div>
                </Field>
              </Grid>

              {poLookup.loading && (
                <div className="mt-3 flex items-center gap-2 text-xs text-muted-foreground">
                  <Loader2 className="h-3.5 w-3.5 animate-spin" /> Fetching PO details…
                </div>
              )}
              {!poLookup.loading && poLookup.notFound && (
                <div className="mt-3 text-xs font-medium text-destructive">PO Number not found</div>
              )}
              {!poLookup.loading && poLookup.error && (
                <div className="mt-3 text-xs font-medium text-destructive">{poLookup.error}</div>
              )}
            </Section>

            <Dialog open={obdOpen} onOpenChange={setObdOpen}>
              <DialogContent className="max-w-4xl">
                <DialogHeader>
                  <DialogTitle>OBD Details</DialogTitle>
                </DialogHeader>
                {obdLookup.loading && (
                  <div className="flex items-center gap-2 py-6 text-sm text-muted-foreground">
                    <Loader2 className="h-4 w-4 animate-spin" /> Fetching OBD details…
                  </div>
                )}
                {!obdLookup.loading && obdLookup.notFound && (
                  <div className="py-6 text-sm font-medium text-destructive">OBD not found</div>
                )}
                {!obdLookup.loading && obdLookup.error && (
                  <div className="py-6 text-sm font-medium text-destructive">{obdLookup.error}</div>
                )}
                {!obdLookup.loading && obdLookup.lines.length > 0 && (
                  <div className="overflow-x-auto">
                    <table className="w-full text-sm">
                      <thead>
                        <tr className="border-b text-left text-xs uppercase tracking-wider text-muted-foreground">
                          {OBD_LINE_FIELDS.map((f) => (
                            <th
                              key={f.key}
                              className={`whitespace-nowrap py-2 pr-3 font-medium ${f.align === "right" ? "text-right" : ""}`}
                            >
                              {f.label || f.key}
                            </th>
                          ))}
                        </tr>
                      </thead>
                      <tbody>
                        {obdLookup.lines.map((row, idx) => (
                          <tr key={idx} className="border-b last:border-0">
                            {OBD_LINE_FIELDS.map((f) => (
                              <td
                                key={f.key}
                                className={`whitespace-nowrap py-1.5 pr-3 ${f.align === "right" ? "text-right font-mono" : ""}`}
                              >
                                {row[f.key] === null || row[f.key] === undefined
                                  ? "—"
                                  : String(row[f.key])}
                              </td>
                            ))}
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </DialogContent>
            </Dialog>

            {itemFields.length > 0 && (
              <Section title="Line Items (_Item)">
                <div className="overflow-x-auto">
                  <table className="w-full text-sm">
                    <thead>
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
}: {
  field: FieldDef;
  value: string | number | boolean | undefined;
  onChange: (v: string | number | boolean) => void;
  compact?: boolean;
  attempted?: boolean;
  lowConfidence?: boolean;
}) {
  const base = `${compact ? "h-8" : "h-9"} w-full rounded-md border-b bg-background px-2.5 text-sm outline-none`;
  const v = value ?? (field.type === "number" ? 0 : field.type === "boolean" ? false : "");
  const quantity = isQuantityField(field.key);
  const quantityInvalid = quantity && attempted && String(v).trim() !== "" && !isValidQuantity(v);
  const invalid = missingRequired(v, Boolean(field.required), attempted) || quantityInvalid;
  const errorId = useId();
  const confidenceId = useId();
  const describedBy = [invalid ? errorId : "", lowConfidence ? confidenceId : ""].filter(Boolean).join(" ") || undefined;
  const error = invalid ? <p id={errorId} role="alert" className="mt-1 text-xs text-destructive">{quantityInvalid ? "Enter a quantity of 0 or more." : `${field.label || field.key} is required.`}</p> : null;
  const confidenceWarning = lowConfidence
    ? <p id={confidenceId} className="mt-1 whitespace-normal text-[11px] font-medium text-warning">Low OCR confidence — review this value.</p>
    : null;
  const confidenceClass = lowConfidence ? "border-warning bg-warning/10" : "";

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
    />{error}{confidenceWarning}</>
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="portal-card rounded-lg border bg-card p-5 shadow-card">
      <h3 className="portal-section-title mb-4 font-display text-sm font-semibold text-foreground">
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
