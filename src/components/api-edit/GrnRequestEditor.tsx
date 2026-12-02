import { useRef, useState } from "react";
import type { SapApi } from "@/lib/sapApisStore";
import { parseGrnRequest } from "@/lib/grnRequest";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Upload } from "lucide-react";
import { toast } from "sonner";

export function GrnRequestEditor({ api, onChange, attempted }: { api: SapApi; onChange: (next: SapApi) => void; attempted: boolean }) {
  const file = useRef<HTMLInputElement>(null);
  const [importError, setImportError] = useState("");
  let error = importError;
  if (attempted && api.requestPayloadSource === "configured") {
    try { parseGrnRequest(api.requestPayloadJson); } catch (e) { error = e instanceof Error ? e.message : String(e); }
  }
  return <section className="space-y-3">
    <div className="flex flex-wrap items-end justify-between gap-3">
      <div className="w-full sm:w-64">
        <Label htmlFor="grn-payload-source">Posting payload source</Label>
        <Select value={api.requestPayloadSource ?? "screen"} onValueChange={(value) => onChange({ ...api, requestPayloadSource: value === "configured" ? "configured" : "screen" })}>
          <SelectTrigger id="grn-payload-source"><SelectValue /></SelectTrigger>
          <SelectContent><SelectItem value="screen">Screen values</SelectItem><SelectItem value="configured">Configured JSON</SelectItem></SelectContent>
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
          onChange({ ...api, requestPayloadSource: "configured", requestPayloadJson: text });
          toast.success("Request JSON imported. Save the API to apply it.");
        } catch (e) { setImportError(e instanceof Error ? e.message : String(e)); }
      }} />
    </div>
    <Label htmlFor="grn-request-json">Configured request JSON</Label>
    <Textarea id="grn-request-json" value={api.requestPayloadJson ?? ""} aria-invalid={Boolean(error)} className="min-h-40 font-mono text-xs" onChange={(event) => {
      setImportError("");
      onChange({ ...api, requestPayloadSource: "configured", requestPayloadJson: event.target.value });
    }} />
    {error && <p className="text-sm text-destructive" role="alert">{error}</p>}
  </section>;
}