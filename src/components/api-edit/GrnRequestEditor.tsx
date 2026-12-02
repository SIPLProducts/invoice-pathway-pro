import { useEffect, useRef, useState } from "react";
import type { SapApi } from "@/lib/sapApisStore";
import { GRN_REQUEST_EXAMPLES, parseGrnRequest, usesLineCountGrnRequest } from "@/lib/grnRequest";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Upload } from "lucide-react";
import { toast } from "sonner";

export function GrnRequestEditor({ api, onChange, attempted }: { api: SapApi; onChange: (next: SapApi) => void; attempted: boolean }) {
  const file = useRef<HTMLInputElement>(null);
  const [importError, setImportError] = useState("");
  const [kind, setKind] = useState<"single" | "multiple">("single");
  const automatic = usesLineCountGrnRequest(api);
  useEffect(() => {
    if (automatic) return;
    onChange({
      ...api,
      requestPayloadSource: "by-line-count",
      requestSinglePayloadJson: api.requestSinglePayloadJson ?? api.requestPayloadJson ?? GRN_REQUEST_EXAMPLES.single,
      requestMultiplePayloadJson: api.requestMultiplePayloadJson ?? GRN_REQUEST_EXAMPLES.multiple,
    });
  }, [api, automatic, onChange]);
  const text = automatic ? (kind === "single" ? api.requestSinglePayloadJson : api.requestMultiplePayloadJson) : api.requestPayloadJson;
  const saveText = (value: string) => {
    onChange(automatic ? {
      ...api, requestPayloadSource: "by-line-count",
      ...(kind === "single" ? { requestSinglePayloadJson: value } : { requestMultiplePayloadJson: value }),
    } : { ...api, requestPayloadSource: "configured", requestPayloadJson: value });
  };
  let error = importError;
  if (attempted && (api.requestPayloadSource === "configured" || automatic)) {
    try { parseGrnRequest(text); } catch (e) { error = e instanceof Error ? e.message : String(e); }
  }
  return <section className="space-y-3">
    <div className="flex flex-wrap items-end justify-between gap-3">
      <div className="w-full sm:w-72">
        <Label htmlFor="grn-payload-source">Posting payload source</Label>
        <Select value="by-line-count" onValueChange={() => {
          setImportError("");
          onChange({
            ...api, requestPayloadSource: "by-line-count",
            requestSinglePayloadJson: api.requestSinglePayloadJson ?? GRN_REQUEST_EXAMPLES.single,
            requestMultiplePayloadJson: api.requestMultiplePayloadJson ?? GRN_REQUEST_EXAMPLES.multiple,
          });
        }}>
          <SelectTrigger id="grn-payload-source"><SelectValue /></SelectTrigger>
          <SelectContent><SelectItem value="by-line-count">Configured JSON by line count</SelectItem></SelectContent>
        </Select>
      </div>
      <Button variant="outline" className="gap-2" onClick={() => file.current?.click()}><Upload className="h-4 w-4" />Import request JSON</Button>
      <input ref={file} type="file" accept=".json,application/json,text/plain" className="hidden" aria-label="Import GRN request JSON" onChange={async (event) => {
        const picked = event.target.files?.[0];
        event.target.value = "";
        if (!picked) return;
        try {
          const text = await picked.text();
          parseGrnRequest(text);
          setImportError("");
          saveText(text);
          toast.success("Request JSON imported. Save the API to apply it.");
        } catch (e) { setImportError(e instanceof Error ? e.message : String(e)); }
      }} />
    </div>
    {automatic && <Tabs value={kind} onValueChange={(value) => { setKind(value === "multiple" ? "multiple" : "single"); setImportError(""); }}>
      <TabsList className="grid w-full grid-cols-2 sm:w-auto sm:inline-flex"><TabsTrigger value="single">Single line item</TabsTrigger><TabsTrigger value="multiple">Multiple line items</TabsTrigger></TabsList>
    </Tabs>}
    <Label htmlFor="grn-request-json">{automatic ? `${kind === "single" ? "Single line item" : "Multiple line items"} request JSON` : "Configured request JSON"}</Label>
    <Textarea id="grn-request-json" value={text ?? ""} aria-invalid={Boolean(error)} className="min-h-40 font-mono text-xs" onChange={(event) => {
      setImportError("");
      saveText(event.target.value);
    }} />
    {error && <p className="text-sm text-destructive" role="alert">{error}</p>}
  </section>;
}