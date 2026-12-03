import { useId, useState } from "react";
import { format } from "date-fns";
import { CalendarClock, Check, X } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Calendar } from "@/components/ui/calendar";
import { Popover, PopoverContent, PopoverTrigger, PopoverClose } from "@/components/ui/popover";
import { missingRequired } from "@/lib/fieldState";
import { vehicleCalendarDate, vehicleDateLabel, vehicleDateTimeMinuteValue, vehicleTimeLabel, type vehicleDateTimePair } from "@/lib/dmrVehicleDateTime";

type Pair = NonNullable<ReturnType<typeof vehicleDateTimePair>>;

export function DmrVehicleDateTimeField({ pair, date, time, attempted, lowConfidence, onChange }: {
  pair: Pair;
  date: unknown;
  time: unknown;
  attempted: boolean;
  lowConfidence: boolean;
  onChange: (value: string) => void;
}) {
  const id = useId();
  const value = vehicleDateTimeMinuteValue(date, time);
  const [draftDate, setDraftDate] = useState("");
  const [draftTime, setDraftTime] = useState("");
  const [changed, setChanged] = useState(false);
  const draftValue = vehicleDateTimeMinuteValue(draftDate, draftTime);
  const calendarDate = vehicleCalendarDate(draftDate);
  const invalidFields = [
    ...(missingRequired(date, Boolean(pair.date.required), attempted) ? [pair.date.label] : []),
    ...(missingRequired(time, Boolean(pair.time.required), attempted) ? [pair.time.label] : []),
  ];
  const partial = !value && [date, time].some((part) => String(part ?? "").trim());
  const hasValue = Boolean(value || partial);
  const description = invalidFields.length > 0 || lowConfidence || partial;
  return (
    <div className="min-w-0">
      <label htmlFor={`${id}-trigger`} className="mb-1 block text-xs font-medium text-muted-foreground">
        {pair.label}{pair.date.required || pair.time.required ? " *" : ""}
      </label>
      <div className="flex min-w-0 items-center gap-0.5">
        <Popover onOpenChange={(open) => {
          if (!open) return;
          setDraftDate(String(date ?? "").trim());
          setDraftTime(vehicleTimeLabel(time));
          setChanged(false);
        }}>
          <PopoverTrigger asChild>
            <Button id={`${id}-trigger`} type="button" variant="outline"
              aria-label={`Choose ${pair.label}`} title={pair.label}
              data-dmr-field={pair.date.key} data-low-confidence={lowConfidence || undefined}
              data-filled={hasValue} data-field-state={invalidFields.length ? "invalid" : hasValue ? "filled" : "empty"}
              aria-invalid={invalidFields.length > 0} aria-describedby={description ? `${id}-details` : undefined}
              className={`portal-input h-9 min-w-0 flex-1 justify-start gap-0.5 px-0.5 text-left font-normal text-foreground ${lowConfidence ? "border-warning bg-warning/10" : ""}`}>
              <CalendarClock className="h-3 w-3 shrink-0" />
              <span className="min-w-0 whitespace-nowrap text-[10px] leading-4 tabular-nums">
                {vehicleDateLabel(date) || "—"} {vehicleTimeLabel(time) || "—"}
              </span>
            </Button>
          </PopoverTrigger>
          <PopoverContent align="end" className="max-h-[var(--radix-popover-content-available-height)] w-80 max-w-[calc(100vw-2rem)] space-y-2 overflow-y-auto p-3">
            <p className="text-xs font-medium">{pair.label}</p>
            <Calendar mode="single" selected={calendarDate} defaultMonth={calendarDate} required
              initialFocus className="pointer-events-auto p-0"
              onSelect={(selected) => {
                if (!selected) return;
                setDraftDate(format(selected, "yyyy-MM-dd"));
                setChanged(true);
              }} />
            <label htmlFor={id} className="block text-xs font-medium">Time</label>
            <Input id={id} aria-label={`${pair.label} time`} type="time" step="60"
              aria-invalid={invalidFields.length > 0}
              className={`h-9 min-w-0 px-2 text-sm ${lowConfidence ? "border-warning bg-warning/10" : ""}`}
              value={draftTime} onChange={(event) => {
                setDraftTime(vehicleTimeLabel(event.target.value));
                setChanged(true);
              }} />
            <div className="flex justify-end">
              <PopoverClose asChild><Button type="button" variant="outline" size="icon" className="h-7 w-7" aria-label="Done" title="Done"
                disabled={changed && !draftValue} onClick={() => { if (changed && draftValue) onChange(draftValue); }}>
                <Check className="h-3.5 w-3.5" /></Button></PopoverClose>
            </div>
          </PopoverContent>
        </Popover>
        {hasValue && <Button type="button" variant="ghost" size="icon" className="h-9 w-3 shrink-0"
          aria-label={`Clear ${pair.label}`} title={`Clear ${pair.label}`} onClick={() => onChange("")}>
          <X className="h-3 w-3" />
        </Button>}
      </div>
      {description && <div id={`${id}-details`} className="mt-1 text-xs">
        {partial && <p className="text-muted-foreground">{[vehicleDateLabel(date), vehicleTimeLabel(time)].filter((part) => String(part ?? "").trim()).join(" · ")}</p>}
        {invalidFields.map((label) => <p key={label} role="alert" className="text-destructive">{label} is required.</p>)}
        {lowConfidence && <p className="text-warning">Low OCR confidence — review this value.</p>}
      </div>}
    </div>
  );
}