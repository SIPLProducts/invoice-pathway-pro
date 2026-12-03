import { RotateCcw, Save, X } from "lucide-react";
import { Button } from "@/components/ui/button";

export type SesAction = "post" | "cancel";

export function SesActions({ action, onReset, onPost, canPost = false, busy = false }: {
  action: SesAction; onReset: () => void; onPost?: () => void; canPost?: boolean; busy?: boolean;
}) {
  const cancel = action === "cancel";
  return <>
    <Button variant="warning" size="sm" disabled={busy} onClick={onReset}><RotateCcw className="h-4 w-4" />Reset</Button>
    <Button variant={cancel ? "destructive" : "success"} size="sm" disabled={cancel || !canPost || busy} onClick={onPost}>
      {cancel ? <X className="h-4 w-4" /> : <Save className="h-4 w-4" />}{cancel ? "Cancel SES" : busy ? "Posting…" : "Post SES"}
    </Button>
  </>;
}
