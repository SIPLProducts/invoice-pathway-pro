import { useId } from "react";
import { CalendarClock, Check, X } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Popover, PopoverContent, PopoverTrigger, PopoverClose } from "@/components/ui/popover";
import { missingRequired } from "@/lib/fieldState";
import { vehicleDateTimeMinuteValue, vehicleTimeLabel, type vehicleDateTimePair } from "@/lib/dmrVehicleDateTime";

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
      <div className="flex min-w-0 items-center gap-1">
        <Popover>
          <PopoverTrigger asChild>
            <Button id={`${id}-trigger`} type="button" variant="outline"
              aria-label={`Choose ${pair.label}`} title={pair.label}
              data-dmr-field={pair.date.key} data-low-confidence={lowConfidence || undefined}
              data-filled={hasValue} data-field-state={invalidFields.length ? "invalid" : hasValue ? "filled" : "empty"}
              aria-invalid={invalidFields.length > 0} aria-describedby={description ? `${id}-details` : undefined}
              className={`portal-input h-9 min-w-0 flex-1 justify-start gap-1.5 px-1.5 text-left font-normal text-foreground ${lowConfidence ? "border-warning bg-warning/10" : ""}`}>
              <CalendarClock className="h-3.5 w-3.5 shrink-0" />
              <span className="min-w-0 whitespace-normal text-[11px] leading-4">
                <span className="block">{String(date ?? "").trim() || "—"}</span>
                <span className="block">{vehicleTimeLabel(time) || "—"}</span>
              </span>
            </Button>
          </PopoverTrigger>
          <PopoverContent align="end" className="w-80 max-w-[calc(100vw-2rem)] space-y-2 p-3">
            <label htmlFor={id} className="block text-xs font-medium">{pair.label}</label>
            <Input id={id} aria-label={pair.label} type="datetime-local" step="60"
              aria-invalid={invalidFields.length > 0}
              className={`h-9 min-w-0 px-2 text-sm ${lowConfidence ? "border-warning bg-warning/10" : ""}`}
              value={value} onChange={(event) => onChange(event.target.value)} />
            <div className="flex justify-end">
              <PopoverClose asChild><Button type="button" variant="outline" size="icon" className="h-7 w-7" aria-label="Done" title="Done"><Check className="h-3.5 w-3.5" /></Button></PopoverClose>
            </div>
          </PopoverContent>
        </Popover>
        {hasValue && <Button type="button" variant="ghost" size="icon" className="h-9 w-5 shrink-0"
          aria-label={`Clear ${pair.label}`} title={`Clear ${pair.label}`} onClick={() => onChange("")}>
          <X className="h-3.5 w-3.5" />
        </Button>}
      </div>
      {description && <div id={`${id}-details`} className="mt-1 text-xs">
        {partial && <p className="text-muted-foreground">{[date, vehicleTimeLabel(time)].filter((part) => String(part ?? "").trim()).join(" · ")}</p>}
        {invalidFields.map((label) => <p key={label} role="alert" className="text-destructive">{label} is required.</p>)}
        {lowConfidence && <p className="text-warning">Low OCR confidence — review this value.</p>}
      </div>}
    </div>
  );
}