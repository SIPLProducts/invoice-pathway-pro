import { useEffect, useMemo, useState } from "react";
import { PageHeader } from "@/components/PageHeader";
import { emptyFilters, SesFilters, SesFilterValues } from "@/components/ses/SesFilters";
import { SesForm } from "@/components/ses/SesForm";
import { SesList } from "@/components/ses/SesList";
import { sampleSheets, SesSheet } from "@/components/ses/sesTypes";
import { useSesGateSelection } from "@/hooks/useSesGateSelection";
import { SesGateSelection } from "@/components/ses/SesGateSelection";

import { sesGatePo, sesGateText, sesSheetFromGate } from "@/lib/sesGateData";

const blank = (): SesSheet => ({ id: "", name: "", supplier: "", poNumber: "", postingDate: "", reference: "", documentStatus: "In Process (10)",
  approvalStatus: "Workflow not yet started (10)", createdBy: "", createdOn: "", origin: "Manual", editingStatus: "Draft", items: [] });

export default function SESCreate() {
  const [sheets, setSheets] = useState<SesSheet[]>(sampleSheets);
  const [draft, setDraft] = useState<SesFilterValues>(emptyFilters);
  const [applied, setApplied] = useState<SesFilterValues>(emptyFilters);
  const [open, setOpen] = useState<SesSheet | null>(null);
  const selection = useSesGateSelection(draft.poNumber, !open);
  useEffect(() => {
    const row = selection.gate.row;
    if (row) setDraft((current) => ({ ...current, poNumber: sesGatePo(row, selection.childKey), supplier: sesGateText(row, "vendor_name", "vendor") }));
  }, [selection.gate.row, selection.childKey]);
  const clearFilters = () => { selection.reset(); setDraft(emptyFilters); setApplied(emptyFilters); };
  const clearSelection = () => {
    selection.reset();
    setDraft((current) => ({ ...current, poNumber: "", supplier: "" }));
    setApplied((current) => ({ ...current, poNumber: "", supplier: "" }));
  };

  const filtered = useMemo(() => {
    const has = (v: string, q: string) => !q || v.toLowerCase().includes(q.toLowerCase());
    return sheets.filter((s) => (applied.editing === "All" || s.editingStatus === applied.editing) && has(s.supplier, applied.supplier) &&
      has(s.id, applied.sheet) && has(s.name, applied.name) && has(s.documentStatus, applied.docStatus) && has(s.approvalStatus, applied.approval) &&
      has(s.origin, applied.origin) && has(s.poNumber, applied.poNumber) && (!applied.from || s.createdOn.slice(0, 10) >= applied.from) && (!applied.to || s.createdOn.slice(0, 10) <= applied.to));
  }, [sheets, applied]);

  if (open) return (
    <SesForm key={open.id || "new"} initial={open} onBack={() => setOpen(null)}
      onSaved={(s) => setSheets((all) => [s, ...all.filter((x) => x.id !== s.id && x.id !== open.id)])}
      onDeleted={(id) => { setSheets((all) => all.filter((x) => x.id !== id)); setOpen(null); }} />
  );
  return (
    <div className="space-y-4">
      <PageHeader title="Service Entry Sheets" description="Find existing service entry sheets or create a new one." />
      <div className="grid min-w-0 items-start gap-4 md:grid-cols-12">
        <div className="min-w-0 md:col-span-8 lg:col-span-9">
          <SesFilters value={draft} onChange={setDraft} onGo={() => setApplied(draft)} onClear={clearFilters}
            onSearchPo={() => void selection.search()} poLoading={selection.lookup.loading || selection.gate.loading} />
        </div>
        <div className="min-w-0 md:col-span-4 lg:col-span-3">
          <SesGateSelection selection={selection} editing onClear={clearSelection} />
        </div>
      </div>
      {selection.gate.row && <section aria-label="Selected Gate details" className="space-y-3 border-t pt-4">
        <h3 className="font-display font-semibold">Gate {selection.gate.id}</h3>
        <dl className="grid grid-cols-2 gap-3 md:grid-cols-4">
          {[["PO Number", sesGatePo(selection.gate.row, selection.childKey)], ["Supplier", sesGateText(selection.gate.row, "vendor_name", "vendor")], ["Reference", sesGateText(selection.gate.row, "invoice_no", "reference_doc")], ["Plant", sesGateText(selection.gate.row, "plant")]].map(([label, value]) => <div key={label}><dt className="text-xs text-muted-foreground">{label}</dt><dd className="break-words text-sm">{value || "—"}</dd></div>)}
        </dl>
        <div className="overflow-x-auto"><table className="w-full text-sm"><thead className="bg-muted text-muted-foreground"><tr>{["PO Item", "Material", "Description", "Quantity", "Unit"].map((label) => <th key={label} className="px-3 py-2 text-left">{label}</th>)}</tr></thead><tbody>{sesSheetFromGate(blank(), selection.gate.row, selection.childKey).items.map((item, index) => <tr key={index} className="border-b"><td className="px-3 py-2">{item.poItem}</td><td className="px-3 py-2">{item.product}</td><td className="px-3 py-2">{item.description}</td><td className="px-3 py-2">{item.quantity}</td><td className="px-3 py-2">{item.unit}</td></tr>)}</tbody></table></div>
      </section>}
      <SesList sheets={filtered} onOpen={setOpen} onCreate={() => setOpen(selection.gate.row ? sesSheetFromGate(blank(), selection.gate.row, selection.childKey) : blank())} />
    </div>
  );
}
