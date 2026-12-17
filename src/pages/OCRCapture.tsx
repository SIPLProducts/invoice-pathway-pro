import { focusWorkspacePlant, useWorkspaceEdits } from '@/lib/workspaceEdits';
import { selectedScopePlants, useUserScope, workspacePlantLabel } from '@/lib/userScope';
import { useAuth } from "@/lib/auth";
import { transferInvoice } from "@/lib/dmrAttachments";
import { dmrCreateApi } from "@/lib/dmrCreateApi";
import { dmrOcrFields } from "@/lib/dmrEntryForm";
import { useSapConnection } from "@/lib/sapConnection";
import { useMemo, useState } from "react";
import { RECEIPT_TYPES, type ReceiptType } from "@/lib/receiptEntry";
import { useNavigate } from "react-router-dom";
import { PageHeader } from "@/components/PageHeader";
import { Button } from "@/components/ui/button";
import { Keyboard } from "lucide-react";
import { OcrCaptureCard } from "@/components/OcrCaptureCard";
import { useSapApis, type FieldDef } from "@/lib/sapApisStore";

export default function OCRCapture() {
  // Load the global connection before navigating to the PO lookup form.
  useSapConnection();
  const navigate = useNavigate();
  const { user } = useAuth();
  const scope = useUserScope();
  const plants = selectedScopePlants(scope);
  const plantReady = !!scope?.ready && plants.length === 1;
  const apis = useSapApis();
  const [receiptType, setReceiptType] = useState<ReceiptType>("DMR");
  const [busy, setBusy] = useState(false);
  useWorkspaceEdits(false, busy);

  // Same API the Create DMR screen uses, so extracted keys match its fields.
  const api = useMemo(() => dmrCreateApi(apis), [apis]);

  const pick = (req?: FieldDef[], res?: FieldDef[]) => {
    const r = (req ?? []).filter((f) => f.showInForm !== false && f.key);
    return r.length ? r : (res ?? []).filter((f) => f.key);
  };
  const { headerFields, itemFields } = dmrOcrFields(
    pick(api?.requestHeaderFields, api?.responseHeaderFields),
    pick(api?.requestItemFields, api?.responseItemFields),
  );

  return (
    <>
      <PageHeader
        title="OCR Invoice Capture"
        description={`${receiptType} invoice capture`}
        actions={
          <Button variant="outline" size="sm" disabled={busy} onClick={() => navigate("/dmr/new", { state: { receiptType } })}>
            <Keyboard className="h-4 w-4" /> Manual Entry
          </Button>
        }
      />

      <div role="radiogroup" aria-label="Receipt type" className="mb-5 grid grid-cols-1 gap-2 sm:grid-cols-3">
        {RECEIPT_TYPES.map((type) => <Button key={type.id} type="button" role="radio"
          aria-checked={receiptType === type.id} variant={receiptType === type.id ? "default" : "outline"}
          disabled={busy} className="h-auto min-h-11 justify-start whitespace-normal px-3 py-2 text-left"
          onClick={() => setReceiptType(type.id)}>
          <span className="font-semibold">{type.id}</span><span className="text-xs">{type.name}</span>
        </Button>)}
      </div>
      <section aria-label="Invoice target plant" className="mb-4 rounded-md border bg-muted/30 p-4">
        <p className="font-medium">{plantReady ? `Target plant: ${workspacePlantLabel(plants[0])}` : 'Select one plant before extracting your invoice.'}</p>
        <p className="mt-1 text-sm text-muted-foreground">Confirm the plant in the top bar before extraction. If the invoice belongs to another plant, Create DMR will explain the mismatch and keep your data.</p>
        <Button type="button" variant="outline" size="sm" className="mt-3" disabled={busy} onClick={focusWorkspacePlant}>Select Plant</Button>
      </section>
      <OcrCaptureCard
        key={receiptType}
        extractionDisabled={!plantReady}
        onBusyChange={setBusy}
        headerFields={api ? headerFields : []}
        itemFields={api ? itemFields : []}
        onExtracted={({ files, header, items, confidence, confidenceThreshold, highlightLowConfidence }) => {
          navigate("/dmr/new", { state: { receiptType, invoiceToken: user ? transferInvoice(user.id, files) : undefined, ocr: { header, items, confidence, confidenceThreshold, highlightLowConfidence } } });
        }}
      />
    </>
  );
}
