import { RotateCcw } from "lucide-react";
import { GateSearch } from "@/components/GateSearch";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { getPath } from "@/lib/getPath";
import { dmrRowStatusTone } from "@/lib/dmrRowStatus";
import type { useSesGateSelection } from "@/hooks/useSesGateSelection";

export function SesGateSelection({ selection, editing, onClear }: {
  selection: ReturnType<typeof useSesGateSelection>; editing: boolean; onClear: () => void;
}) {
  const { lookup, gate } = selection;
  const status = gate.row ? String(getPath(gate.row, "gate_status") ?? "") : "";
  const tone = gate.row ? dmrRowStatusTone(gate.row) : undefined;
  return (
    <aside aria-label="Selection" className="min-w-0 rounded-xl bg-gradient-primary p-4 text-primary-foreground shadow-card md:sticky md:top-4">
      <h3 className="mb-2 font-display text-base font-semibold">Selection</h3>
      <div className="space-y-1.5">
        <Label className="text-xs font-semibold text-primary-foreground/90">Gate ID</Label>
        <GateSearch key={lookup.active ? "po" : "all"} ids={lookup.ids} value={gate.id} loading={lookup.loading || gate.loading} disabled={!editing} onPick={(id) => void selection.pick(id)} />
        {lookup.loading && <p role="status" className="text-xs">Searching Gate IDs…</p>}
        {lookup.active && !lookup.loading && !lookup.error && <p role="status" className="text-xs">{lookup.ids.length ? `${lookup.ids.length} Gate ID${lookup.ids.length === 1 ? "" : "s"} found` : "No eligible Gate IDs found for this PO Number."}</p>}
        {gate.loading && <p role="status" className="text-xs">Loading DMR status…</p>}
        {(lookup.error || gate.error) && <p role="alert" className="break-words text-xs">{lookup.error || gate.error}</p>}
        {(lookup.active || gate.id) && <div className="flex flex-wrap items-end justify-between gap-2 pt-2">
          <div aria-label="Selected DMR status" aria-live="polite" className="min-w-0 flex-1 space-y-1">
            <p className="text-xs font-semibold">DMR Status</p>
            <div className="min-h-7">{status.trim() && <Badge variant="outline" className={`max-w-full whitespace-normal break-words rounded-md px-2.5 py-1 text-xs font-bold ${tone ? `dmr-status-${tone} dmr-status-badge` : "bg-background text-muted-foreground"}`}>{status}</Badge>}</div>
          </div>
          <Button variant="outline" size="sm" className="selection-clear h-8 shrink-0 px-3 text-xs" disabled={!editing} onClick={onClear}><RotateCcw aria-hidden="true" />Clear</Button>
        </div>}
      </div>
    </aside>
  );
}