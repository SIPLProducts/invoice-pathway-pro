import { useEffect, useRef, useState } from "react";
import type { FieldDef, SapApi } from "@/lib/sapApisStore";
import { useSapConnection } from "@/lib/sapConnection";
import { duplicateInvoice, DUPLICATE_INVOICE, invoiceCombination, invoiceField } from "@/lib/dmrInvoice";
import { readSapConfigured } from "@/lib/sapConfiguredRead";

type Check = { key: string; state: "checking" | "clear" | "duplicate" | "error"; message: string };

export function useDmrInvoiceCheck(enabled: boolean, apis: SapApi[], header: Record<string, unknown>, fields: FieldDef[]) {
  const connection = useSapConnection();
  const api = apis.find((candidate) => candidate.status === "Active" && candidate.method === "GET" && /get[ _-]?dmr[ _-]?list/i.test(candidate.name));
  let configurationError = "";
  let invoiceKey = "";
  let combination = { plant: "", vendor: "", invoice: "" };
  try {
    combination = invoiceCombination(header, fields);
    invoiceKey = invoiceField(fields, "invoice")?.key ?? "invoice_no";
  } catch (error) { configurationError = error instanceof Error ? error.message : String(error); }
  const key = JSON.stringify([enabled, combination, configurationError, api?.name, api?.endpoint, api?.baseUrl, api?.rowsPath, api?.responseHeaderFields, api?.rowKey, connection?.updatedAt, connection?.middlewareUrl]);
  const current = useRef({ key, api, combination });
  current.current = { key, api, combination };
  const request = useRef<AbortController | null>(null);
  const [check, setCheck] = useState<Check>({ key: "", state: "checking", message: "" });
  const hasInvoice = Boolean(combination.invoice);
  const complete = hasInvoice && Boolean(combination.plant && combination.vendor);

  async function run(): Promise<boolean> {
    const snapshot = current.current;
    request.current?.abort();
    const controller = new AbortController();
    request.current = controller;
    setCheck({ key: snapshot.key, state: "checking", message: "Checking invoice number…" });
    try {
      if (!snapshot.api) throw new Error("Activate Get DMR List in SAP API Settings to check invoice numbers.");
      const rows = await readSapConfigured(snapshot.api, snapshot.api.endpoint, controller.signal);
      if (controller.signal.aborted || current.current.key !== snapshot.key) return false;
      const result = duplicateInvoice(rows, snapshot.combination, snapshot.api);
      const message = result.duplicate ? `${DUPLICATE_INVOICE}${result.gateId ? ` DMR: ${result.gateId}.` : ""}` : "";
      setCheck({ key: snapshot.key, state: result.duplicate ? "duplicate" : "clear", message });
      return !result.duplicate;
    } catch (error) {
      if (!controller.signal.aborted && current.current.key === snapshot.key) setCheck({ key: snapshot.key, state: "error", message: `Invoice check failed: ${error instanceof Error ? error.message : String(error)}` });
      return false;
    }
  }

  useEffect(() => {
    request.current?.abort();
    if (!enabled || !complete || configurationError) return;
    const timer = window.setTimeout(() => { void run(); }, 350);
    return () => { window.clearTimeout(timer); request.current?.abort(); };
    // The snapshot key includes input, configured response fields and connection changes.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);

  const state = check.key === key ? check.state : "checking";
  const blocked = enabled && (Boolean(configurationError) || (hasInvoice && (!complete || state !== "clear")));
  const message = !enabled ? "" : configurationError || (hasInvoice && !complete ? "Enter Plant and Vendor Code to check this invoice number." :
    complete ? check.key === key ? check.message : "Checking invoice number…" : "");
  return {
    blocked, invoiceKey, message, needsVerification: enabled && hasInvoice,
    invalid: enabled && (Boolean(configurationError) || (hasInvoice && (!complete || state === "duplicate" || state === "error"))),
    checking: enabled && complete && state === "checking",
    retry: () => { if (enabled && complete && !configurationError) void run(); },
    verify: async () => {
      if (!enabled) return true;
      if (configurationError) return false;
      if (!hasInvoice) return true;
      if (!complete) return false;
      return run();
    },
  };
}