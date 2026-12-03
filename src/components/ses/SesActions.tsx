import { RotateCcw, Save, X } from "lucide-react";
import { Button } from "@/components/ui/button";

export type SesAction = "post" | "cancel";

export function SesActions({ action, onReset }: { action: SesAction; onReset: () => void }) {
  const cancel = action === "cancel";
  return <>
    <Button variant="warning" size="sm" onClick={onReset}><RotateCcw className="h-4 w-4" />Reset</Button>
    <Button variant={cancel ? "destructive" : "success"} size="sm" disabled>
      {cancel ? <X className="h-4 w-4" /> : <Save className="h-4 w-4" />}{cancel ? "Cancel SES" : "Post SES"}
    </Button>
  </>;
}