import type { ReceiptCheck } from "@/lib/receiptValidation";
import { CheckCircle2, CircleHelp, AlertCircle } from "lucide-react";

export function ReceiptValidation({ checks }: { checks: ReceiptCheck[] }) {
  return <section aria-label="SAP validation" className="mb-5 border-y py-3">
    <h2 className="mb-2 text-sm font-semibold">SAP validation</h2>
    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
      {checks.map((check) => {
        const Icon = check.state === "pass" ? CheckCircle2 : check.state === "fail" ? AlertCircle : CircleHelp;
        return <div key={check.label} className="min-w-0" data-validation={check.label}>
          <div className={`flex items-center gap-1.5 text-xs font-medium ${check.state === "fail" ? "text-destructive" : check.state === "pass" ? "text-success" : "text-muted-foreground"}`}>
            <Icon className="h-4 w-4 shrink-0" /><span>{check.label} — {check.state === "pass" ? "Verified" : check.state === "fail" ? "Mismatch" : "Unverified"}</span>
          </div>
          <p className="mt-1 break-words text-xs text-muted-foreground">{check.detail}</p>
        </div>;
      })}
    </div>
  </section>;
}