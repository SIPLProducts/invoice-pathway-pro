import { Filter, RotateCcw, Search } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { stripCls } from "./sesTypes";
import { SesAction } from "./SesActions";

export interface SesFilterValues {
  supplier: string; sheet: string; name: string; docStatus: string;
  approval: string; from: string; to: string; origin: string; poNumber: string;
}
export const emptyFilters: SesFilterValues = { supplier: "", sheet: "", name: "", docStatus: "", approval: "", from: "", to: "", origin: "", poNumber: "" };

export function SesFilters({ value, onChange, onGo, onClear, onSearchPo, poLoading, action, onActionChange }: {
  value: SesFilterValues; onChange: (v: SesFilterValues) => void; onGo: () => void; onClear: () => void;
  onSearchPo: () => void; poLoading: boolean;
  action: SesAction; onActionChange: (action: SesAction) => void;
}) {
  const set = (k: keyof SesFilterValues) => (e: React.ChangeEvent<HTMLInputElement>) => onChange({ ...value, [k]: e.target.value });
  const field = (label: string, k: keyof SesFilterValues, ph = "") => (
    <div className="space-y-1"><Label className="text-xs">{label}</Label>
      <Input aria-label={label} className="h-8" value={value[k]} placeholder={ph} onChange={set(k)} onKeyDown={(e) => e.key === "Enter" && onGo()} /></div>
  );
  return (
    <section aria-label="Filters" className="overflow-hidden rounded-xl border bg-card shadow-card">
      <div className={`${stripCls} flex items-center gap-2`}><Filter className="h-4 w-4" />Filters</div>
      <div className="grid grid-cols-1 gap-3 p-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="min-w-0 space-y-1"><Label htmlFor="ses-filter-po" className="text-xs">PO Number</Label>
          <div className="flex min-w-0 gap-1">
            <Input id="ses-filter-po" aria-label="PO Number" className="h-8 min-w-0 font-mono" value={value.poNumber} onChange={set("poNumber")} onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); onSearchPo(); } }} />
            <Button type="button" variant="outline" size="icon" className="h-8 w-8 shrink-0" disabled={poLoading} aria-label="Search PO" title="Search PO" onClick={onSearchPo}><Search className="h-4 w-4" /></Button>
          </div></div>
        <div className="space-y-1"><Label className="text-xs" htmlFor="ses-action">Action</Label>
          <Select value={action} onValueChange={(v) => { if (v === "post" || v === "cancel") onActionChange(v); }}>
            <SelectTrigger id="ses-action" aria-label="Action" className="h-8"><SelectValue /></SelectTrigger>
            <SelectContent><SelectItem value="post">Post SES</SelectItem><SelectItem value="cancel">Cancel</SelectItem></SelectContent>
          </Select></div>
        {field("Supplier", "supplier", "Name or number")}
        {field("Service Entry Sheet", "sheet")}
        {field("Name of Service Entry Sheet", "name")}
        {field("Document Status", "docStatus")}
        {field("Approval Status", "approval")}
        <div className="min-w-0 space-y-1 sm:col-span-2"><Label className="text-xs">Created On</Label>
          <div className="grid min-w-0 grid-cols-2 gap-1"><Input aria-label="Created On from" type="date" className="h-8 min-w-0 w-full" value={value.from} onChange={set("from")} />
            <Input aria-label="Created On to" type="date" className="h-8 min-w-0 w-full" value={value.to} onChange={set("to")} /></div></div>
        {field("Origin", "origin")}
      </div>
      <div className="flex justify-end gap-2 border-t px-4 py-2">
        <Button size="sm" variant="outline" onClick={onClear}><RotateCcw className="h-4 w-4" />Clear</Button>
        <Button size="sm" onClick={onGo}><Search className="h-4 w-4" />Go</Button>
      </div>
    </section>
  );
}
