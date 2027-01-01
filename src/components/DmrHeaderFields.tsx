import { InvoiceTotalField } from "./InvoiceTotalField";
import { MessageInfo } from "./MessageInfo";
import type { ReactNode } from "react";
import { Textarea } from "@/components/ui/textarea";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { DmrVehicleDateTimeField } from "@/components/DmrVehicleDateTimeField";
import { isRemarksField, isTransportModeField, TRANSPORT_MODES } from "@/lib/dmrEntryForm";
import { vehicleDateLabel, vehicleDateTimePair, vehicleTimeLabel } from "@/lib/dmrVehicleDateTime";
import type { DmrHeaderBinding, DmrHeaderModel } from "@/lib/dmrHeader";

const text = (value: unknown) => value === null || value === undefined || value === "" ? "—" : String(value);

export function DmrHeaderFields({ model, values, onChange, poControl, totalRecovery }: {
  model: DmrHeaderModel;
  totalRecovery?: { eligible: boolean; disabled?: boolean; missing: boolean; value?: number; onCommit: (value: number) => void };
  poControl?: ReactNode;
  values?: Record<string, string>;
  onChange?: (key: string, value: string) => void;
}) {
  const editable = new Set(onChange ? model.editableFields.map((field) => field.key) : []);
  const valueOf = (binding: DmrHeaderBinding) => binding.sourceKey && values && Object.prototype.hasOwnProperty.call(values, binding.sourceKey)
    ? values[binding.sourceKey] : binding.value;
  const renderField = (binding: DmrHeaderBinding, rowLength = 1) => {
    const { field, sourceKey } = binding;
    if (poControl && field.key === "po_number") return <div key={field.key} className="min-w-0 space-y-1">{poControl}</div>;
    const canEdit = Boolean(sourceKey && editable.has(sourceKey));
    const value = valueOf(binding);
    const selected = value === null || value === undefined ? "" : String(value);
    const update = (next: string) => { if (canEdit && sourceKey) onChange?.(sourceKey, next); };
    const type = model.editableFields.find((candidate) => candidate.key === sourceKey)?.type ?? field.type;
    const displayed = !canEdit && field.type === "date" ? vehicleDateLabel(value) : !canEdit && field.type === "time" ? vehicleTimeLabel(value) : value;
    return <div key={field.key} className={isRemarksField(field.key) ? `min-w-0 space-y-1 ${rowLength > 2 ? "lg:col-span-2" : rowLength > 1 ? "lg:col-span-3" : "sm:col-span-2 lg:col-span-4"}` : "min-w-0 space-y-1"}>
      <label className="block text-xs font-medium text-muted-foreground">{field.label}{field.required ? " *" : ""}</label>
      {isRemarksField(field.key) ? <Textarea aria-label={field.label} data-dmr-field={field.key} readOnly={!canEdit}
        value={canEdit ? selected : text(displayed)} onChange={(event) => update(event.target.value)}
        rows={3} className="min-w-0 text-sm" /> : canEdit && isTransportModeField(field.key) ? <Select value={selected} onValueChange={update}>
        <SelectTrigger aria-label={field.label} className="h-9 min-w-0"><SelectValue placeholder="Select the mode" /></SelectTrigger>
        <SelectContent>
          {selected && !TRANSPORT_MODES.some((mode) => mode === selected) && <SelectItem value={selected} disabled>{selected}</SelectItem>}
          {TRANSPORT_MODES.map((mode) => <SelectItem key={mode} value={mode}>{mode}</SelectItem>)}
        </SelectContent>
      </Select> : <Input aria-label={field.label} data-dmr-field={field.key} readOnly={!canEdit}
        type={canEdit && ["date", "time", "number"].includes(type) ? type : "text"}
        step={type === "number" ? "any" : undefined}
        value={canEdit ? selected : text(displayed)} onChange={(event) => update(event.target.value)}
        className="h-9 min-w-0 text-sm" />}
    </div>;
  };
  return <div className="dmr-saved-fields space-y-5">
    <div className="grid grid-cols-1 gap-5 lg:grid-cols-[minmax(0,1fr)_200px] xl:grid-cols-[minmax(0,1fr)_300px]">
      <div className="min-w-0 space-y-4">
        {model.rows.map((row, index) => <div key={index} className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {row.map((binding) => {
            const fields = row.map((part) => part.field);
            const pair = vehicleDateTimePair(binding.field, fields);
            if (fields.some((field) => vehicleDateTimePair(field, fields)?.time.key === binding.field.key)) return null;
            if (!pair) return renderField(binding, row.length);
            const timeBinding = row.find((part) => part.field.key === pair.time.key);
            if (!timeBinding) return renderField(binding);
            const dateKey = binding.sourceKey;
            const timeKey = timeBinding.sourceKey;
            const date = valueOf(binding);
            const time = valueOf(timeBinding);
            if (dateKey && timeKey && editable.has(dateKey) && editable.has(timeKey)) {
              return <DmrVehicleDateTimeField key={binding.field.key} pair={pair} date={date} time={time} attempted={false} lowConfidence={false}
                onChange={(combined) => {
                  const [nextDate = "", nextTime = ""] = combined.split("T");
                  onChange?.(dateKey, nextDate);
                  onChange?.(timeKey, nextTime);
                }} />;
            }
            return <div key={binding.field.key} className="min-w-0 space-y-1">
              <label className="block text-xs font-medium text-muted-foreground">{pair.label}</label>
              <Input aria-label={pair.label} readOnly className="h-9 min-w-0 text-sm"
                value={`${text(vehicleDateLabel(date))} ${text(vehicleTimeLabel(time))}`} />
            </div>;
          })}
        </div>)}
        {model.extras.length > 0 && <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">{model.extras.map(binding => renderField(binding))}</div>}
      </div>
      <aside className="min-w-0 space-y-3" aria-label="DMR amounts">
        <div className="space-y-1 border-b pb-3">
          {totalRecovery ? <>
            <InvoiceTotalField saved={totalRecovery.missing} allowManual={totalRecovery.eligible} disabled={totalRecovery.disabled} value={totalRecovery.value} onCommit={totalRecovery.onCommit} />
            {!totalRecovery.eligible && <MessageInfo destructive={false} summary="Manual invoice total entry requires SAP settings.">
              To add the missing invoice total, configure writable Total Invoice Value and Total Amount fields in the Update Header API. Enable both fields for sending to SAP and showing in the form, then reopen this receipt. No amount has been changed.
            </MessageInfo>}
          </> : <>
            <label className="block text-xs font-medium text-muted-foreground">Total Invoice Value</label>
            <Input aria-label="Total Invoice Value" readOnly value={text(model.totalKey && values && Object.prototype.hasOwnProperty.call(values, model.totalKey) ? values[model.totalKey] : model.total)} className="h-9 text-right font-mono" />
          </>}
        </div>
        {model.amounts.map(binding => renderField(binding))}
        <div className="space-y-1 border-t pt-3">
          <label className="block text-xs font-medium text-muted-foreground">Total Amount</label>
          <Input aria-label="Total Amount" readOnly value={text(model.totalAmountKey && values && Object.prototype.hasOwnProperty.call(values, model.totalAmountKey) ? values[model.totalAmountKey] : model.totalAmount)} className="h-9 text-right font-mono font-semibold" />
        </div>
      </aside>
    </div>
    {model.additional.length > 0 && <section className="space-y-3 border-t pt-4" aria-label="Additional SAP header fields">
      <h3 className="text-sm font-semibold">Additional SAP header fields</h3>
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {model.additional.map((binding) => <div key={binding.field.key} className="min-w-0 space-y-1">
          <div className="break-words text-xs text-muted-foreground">{binding.field.label}</div>
          <div className="break-words text-sm">{text(binding.value)}</div>
        </div>)}
      </div>
    </section>}
  </div>;
}