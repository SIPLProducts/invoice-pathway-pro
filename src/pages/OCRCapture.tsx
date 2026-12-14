import { useWorkspaceEdits } from '@/lib/workspaceEdits';
import { scopeHasPlant, getUserScope, plantProperty, scopePlantValue } from '@/lib/userScope';
import { toast } from 'sonner';
import { useAuth } from "@/lib/auth";
import { transferInvoice } from "@/lib/dmrAttachments";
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
  const apis = useSapApis();
  const [receiptType, setReceiptType] = useState<ReceiptType>("DMR");
  const [busy, setBusy] = useState(false);
  useWorkspaceEdits(false, busy);

  // Same API the Create DMR screen uses, so extracted keys match its fields.
  const api = useMemo(
    () =>
      apis.find((a) => /^\s*create[_ ]?dmr\s*$/i.test(a.name)) ??
      apis.find((a) => /create[_ ]?gate[_ ]?service/i.test(a.name)) ??
      apis.find((a) => /gate/i.test(a.name)),
    [apis],
  );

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
      <OcrCaptureCard
        key={receiptType}
        onBusyChange={setBusy}
        headerFields={api ? headerFields : []}
        itemFields={api ? itemFields : []}
        onExtracted={({ files, header, items, confidence, confidenceThreshold, highlightLowConfidence }) => {
          const scope = getUserScope();
          const code = scopePlantValue(header, plantProperty(api));
          if (scope && (code && !scopeHasPlant(scope, code) || new Set([code, ...items.map(item => scopePlantValue(item))].filter(Boolean)).size > 1 || items.some(item => scopePlantValue(item) && !scopeHasPlant(scope, scopePlantValue(item))))) {
            toast.error('This invoice belongs to a different plant. Select its assigned plant before continuing.'); return;
          }
          navigate("/dmr/new", { state: { receiptType, invoiceToken: user ? transferInvoice(user.id, files) : undefined, ocr: { header, items, confidence, confidenceThreshold, highlightLowConfidence } } });
        }}
      />
    </>
  );
}
