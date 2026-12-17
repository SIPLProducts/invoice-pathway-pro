import { useBrandLoading } from "@/hooks/useBrandLoading";
import { invoiceFileError, INVOICE_ACCEPT } from "@/lib/dmrInvoiceFileRules";
import { useEffect, useRef, useState } from "react";
import { Camera, Upload, Sparkles, X, FileText, Loader2, Plus, ArrowLeft, ArrowRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import type { FieldDef } from "@/lib/sapApisStore";
import { lowConfidenceKeys } from "@/lib/llmSettings";

import { composeOcrDocument, moveInvoicePage } from "@/lib/ocrDocuments";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";

type Row = Record<string, string | number | boolean>;

interface ExtractedPayload {
  header: Record<string, unknown>;
  items: Record<string, unknown>[];
  confidence: Record<string, number>;
  confidenceThreshold?: number;
  highlightLowConfidence?: boolean;
}

interface Props {
  headerFields: FieldDef[];
  itemFields: FieldDef[];
  onBusyChange?: (busy: boolean) => void;
  extractionDisabled?: boolean;
  onExtracted: (data: {
    files: File[];
    header: Row;
    items: Row[];
    confidence: Record<string, number>;
    confidenceThreshold: number;
    highlightLowConfidence: boolean;
  }) => void;
}

function fileToBase64(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const result = reader.result as string;
      // strip the data URL prefix
      const idx = result.indexOf(",");
      resolve(idx >= 0 ? result.slice(idx + 1) : result);
    };
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(file);
  });
}

function coerceForField(value: unknown, type: FieldDef["type"]): string | number | boolean | null {
  if (value === null || value === undefined || value === "") return null;
  if (type === "number") {
    const n = typeof value === "number" ? value : Number(String(value).replace(/[, ]/g, ""));
    return Number.isFinite(n) ? n : null;
  }
  if (type === "boolean") {
    if (typeof value === "boolean") return value;
    const s = String(value).toLowerCase();
    return s === "true" || s === "yes" || s === "1";
  }
  return String(value);
}

export function OcrCaptureCard({ headerFields, itemFields, onExtracted, onBusyChange, extractionDisabled = false }: Props) {
  const cameraRef = useRef<HTMLInputElement>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  const [files, setFiles] = useState<File[]>([]);
  const [selected, setSelected] = useState<File | null>(null);
  const [previews, setPreviews] = useState<string[]>([]);
  const [loading, setLoading] = useState(false);
  useBrandLoading(loading, "Reading invoice…", 10);
  const [summary, setSummary] = useState<string | null>(null);
  const [dragOver, setDragOver] = useState(false);
  useEffect(() => {
    const urls = files.map(f => f.type.startsWith("image/") ? URL.createObjectURL(f) : ""); setPreviews(urls);
    return () => urls.forEach(url => { if (url) URL.revokeObjectURL(url); });
  }, [files]);
  const addFiles = (next: File[]) => {
    if (loading || !next.length) return;
    const problem = next.map(invoiceFileError).find(Boolean);
    if (problem) { toast.error(problem); return; }
    setFiles(old => [...old, ...next]); setSelected(next[0]); setSummary(null);
  };
  const remove = (index: number) => {
    const next = files.filter((_, i) => i !== index); setFiles(next);
    if (selected === files[index]) setSelected(next[Math.min(index, next.length - 1)] ?? null);
    setSummary(null);
  };
  const onDrop = (e: React.DragEvent) => { e.preventDefault(); setDragOver(false); addFiles(Array.from(e.dataTransfer.files)); };
  const selectedIndex = Math.max(0, files.indexOf(selected ?? files[0]));

  const extract = async () => {
    if (extractionDisabled || loading) return;
    if (!files.length) {
      toast.error("Pick a photo or PDF first");
      return;
    }
    if (!headerFields.length && !itemFields.length) {
      toast.error("No form fields are configured yet — open SAP Settings first.");
      return;
    }
    setLoading(true);
    onBusyChange?.(true);
    setSummary(null);
    try {
      const document = await composeOcrDocument(files);
      const fileBase64 = await fileToBase64(document);
      const { data, error } = await supabase.functions.invoke<ExtractedPayload>(
        "ocr-invoice",
        {
          body: {
            fileBase64,
            mimeType: document.type || "application/octet-stream",
            headerFields: headerFields.map((f) => ({ key: f.key, label: f.label, type: f.type })),
            itemFields: itemFields.map((f) => ({ key: f.key, label: f.label, type: f.type })),
          },
        },
      );
      if (error) {
        // Surface AI gateway-specific status in the message when available
        const msg = (error as { message?: string }).message || "OCR failed";
        toast.error(msg);
        return;
      }
      if (!data) {
        toast.error("OCR returned no data");
        return;
      }

      // Coerce extracted values to the form's field types and drop nulls
      const headerRow: Row = {};
      let detected = 0;
      for (const f of headerFields) {
        const v = coerceForField(data.header?.[f.key], f.type);
        if (v !== null) {
          headerRow[f.key] = v;
          detected++;
        }
      }

      const itemRows: Row[] = [];
      for (const raw of data.items ?? []) {
        const row: Row = {};
        let any = false;
        for (const f of itemFields) {
          const v = coerceForField(raw?.[f.key], f.type);
          if (v !== null) {
            row[f.key] = v;
            any = true;
          }
        }
        if (any) itemRows.push(row);
      }

      const confValues = Object.values(data.confidence ?? {}).filter((n) => typeof n === "number");
      const avg = confValues.length
        ? Math.round((confValues.reduce((a, b) => a + b, 0) / confValues.length) * 100)
        : null;

      const confidenceThreshold = data.confidenceThreshold ?? 0.7;
      const highlightLowConfidence = data.highlightLowConfidence ?? true;
      const reviewCount = lowConfidenceKeys(data.confidence ?? {}, confidenceThreshold, highlightLowConfidence).length;
      const summaryText = `${detected} header field${detected === 1 ? "" : "s"} · ${itemRows.length} line item${itemRows.length === 1 ? "" : "s"}${avg !== null ? ` · ${avg}% avg confidence` : ""}${reviewCount ? ` · ${reviewCount} to review` : ""}`;
      setSummary(summaryText);
      onExtracted({
        files,
        header: headerRow,
        items: itemRows,
        confidence: data.confidence ?? {},
        confidenceThreshold,
        highlightLowConfidence,
      });
      toast.success("Form auto-filled from document", { description: summaryText });
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "OCR failed");
    } finally {
      setLoading(false);
      onBusyChange?.(false);
    }
  };

  return (
    <div
      onDragOver={(e) => {
        e.preventDefault();
        setDragOver(true);
      }}
      onDragLeave={() => setDragOver(false)}
      onDrop={onDrop}
      className={`mb-5 rounded-xl border-2 border-dashed p-5 transition-colors ${
        dragOver ? "border-primary bg-primary/5" : "border-primary/30 bg-gradient-surface"
      }`}
    >
      <div className="portal-header-strip portal-header-inset flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-start gap-3">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-gradient-primary text-primary-foreground shadow-glow">
            <Sparkles className="h-5 w-5" />
          </div>
          <div>
            <h3 className="font-display text-base font-semibold">OCR Capture</h3>
            <p className="text-xs text-muted-foreground">
              Snap a photo, upload a PDF, or drop a file here — AI fills the form for you.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap gap-2">
          <input
            ref={cameraRef}
            type="file"
            accept="image/jpeg,image/png,image/webp"
            capture="environment"
            aria-label="Take invoice photos"
            disabled={loading}
            className="hidden"
            onChange={(e) => { addFiles(Array.from(e.target.files ?? [])); e.target.value = ""; }}
          />
          <input
            ref={fileRef}
            type="file"
            accept={INVOICE_ACCEPT}
            multiple
            aria-label="Upload invoice pages"
            disabled={loading}
            className="hidden"
            onChange={(e) => { addFiles(Array.from(e.target.files ?? [])); e.target.value = ""; }}
          />
          <Button
            variant="outline"
            size="sm"
            onClick={() => cameraRef.current?.click()}
            disabled={loading}
          >
            <Camera className="h-4 w-4" /> Take Photo
          </Button>
          <Button
            variant="upload"
            size="sm"
            onClick={() => fileRef.current?.click()}
            disabled={loading}
          >
            <Upload className="h-4 w-4" /> Upload PDF / Image
          </Button>
          <Button
            size="sm"
            onClick={extract}
            disabled={extractionDisabled || loading || !files.length || (!headerFields.length && !itemFields.length)}
          >
            {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Sparkles className="h-4 w-4" />}
            {loading ? "Extracting…" : "Extract with AI"}
          </Button>
        </div>
      </div>

      {files.length > 0 && <div className="mt-4 space-y-3">
        <div className="flex h-64 items-center justify-center overflow-hidden rounded-md border bg-muted sm:h-80">
          {files[selectedIndex]?.type.startsWith("image/") ? <img src={previews[selectedIndex]} alt={files[selectedIndex].name} className="h-full w-full object-contain" /> : <div className="flex max-w-full flex-col items-center gap-3 p-4"><FileText className="h-12 w-12 text-muted-foreground" /><span className="break-all text-sm">{files[selectedIndex]?.name}</span></div>}
        </div>
        <div className="flex flex-wrap items-start gap-2" aria-label="Selected invoice pages">
          {files.map((file, index) => <div key={index} className="w-24 shrink-0 space-y-1">
            <Button type="button" variant={index === selectedIndex ? "default" : "outline"} className="h-20 w-24 p-1" aria-label={`Preview page ${index + 1}: ${file.name}`} aria-pressed={index === selectedIndex} disabled={loading} onClick={() => setSelected(file)}>
              {file.type.startsWith("image/") ? <img src={previews[index]} alt="" className="h-full w-full object-contain" /> : <FileText className="h-8 w-8" />}
            </Button>
            <p className="truncate text-xs" title={file.name}>{index + 1}. {file.name}</p>
            <div className="flex justify-center">
              <Button type="button" variant="ghost" size="icon" className="h-7 w-7" title="Move earlier" aria-label={`Move page ${index + 1} earlier`} disabled={loading || index === 0} onClick={() => { setFiles(old => moveInvoicePage(old, index, -1)); setSummary(null); }}><ArrowLeft className="h-3 w-3" /></Button>
              <Button type="button" variant="ghost" size="icon" className="h-7 w-7" title="Remove page" aria-label={`Remove page ${index + 1}`} disabled={loading} onClick={() => remove(index)}><X className="h-3 w-3" /></Button>
              <Button type="button" variant="ghost" size="icon" className="h-7 w-7" title="Move later" aria-label={`Move page ${index + 1} later`} disabled={loading || index === files.length - 1} onClick={() => { setFiles(old => moveInvoicePage(old, index, 1)); setSummary(null); }}><ArrowRight className="h-3 w-3" /></Button>
            </div>
          </div>)}
          <DropdownMenu><DropdownMenuTrigger asChild><Button type="button" variant="upload" size="icon" className="h-20 w-20" disabled={loading} aria-label="Add invoice pages" title="Add invoice pages"><Plus className="h-6 w-6" /></Button></DropdownMenuTrigger>
            <DropdownMenuContent><DropdownMenuItem onSelect={() => fileRef.current?.click()}><Upload className="mr-2 h-4 w-4" />Upload PDF / Image</DropdownMenuItem><DropdownMenuItem onSelect={() => cameraRef.current?.click()}><Camera className="mr-2 h-4 w-4" />Take Photo</DropdownMenuItem></DropdownMenuContent>
          </DropdownMenu>
        </div>
        {summary && <p className="text-xs font-medium text-success">{summary}</p>}
      </div>}
    </div>
  );
}
