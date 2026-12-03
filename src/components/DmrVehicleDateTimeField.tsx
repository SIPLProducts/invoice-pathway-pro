import { useId } from "react";
import { X } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { missingRequired } from "@/lib/fieldState";
import { vehicleDateTimeValue, type vehicleDateTimePair } from "@/lib/dmrVehicleDateTime";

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
  const value = vehicleDateTimeValue(date, time);
  const invalidFields = [
    ...(missingRequired(date, Boolean(pair.date.required), attempted) ? [pair.date.label] : []),
    ...(missingRequired(time, Boolean(pair.time.required), attempted) ? [pair.time.label] : []),
  ];
  const partial = !value && [date, time].some((part) => String(part ?? "").trim());
  const hasValue = Boolean(value || partial);
  const description = invalidFields.length > 0 || lowConfidence || partial;
  return (
    <div className="min-w-0">
      <label htmlFor={id} className="mb-1 block text-xs font-medium text-muted-foreground">
        {pair.label}{pair.date.required || pair.time.required ? " *" : ""}
      </label>
      <div className="flex min-w-0 items-center gap-1">
        <Input id={id} aria-label={pair.label} type="datetime-local" step="1"
          data-dmr-field={pair.date.key} data-low-confidence={lowConfidence || undefined}
          aria-invalid={invalidFields.length > 0} aria-describedby={description ? `${id}-details` : undefined}
          className={`h-9 min-w-0 flex-1 px-2 text-sm ${lowConfidence ? "border-warning bg-warning/10" : ""}`}
          value={value} onChange={(event) => onChange(event.target.value)} />
        {hasValue && <Button type="button" variant="ghost" size="icon" className="h-9 w-7 shrink-0"
          aria-label={`Clear ${pair.label}`} title={`Clear ${pair.label}`} onClick={() => onChange("")}>
          <X className="h-3.5 w-3.5" />
        </Button>}
      </div>
      {description && <div id={`${id}-details`} className="mt-1 text-xs">
        {partial && <p className="text-muted-foreground">{[date, time].filter((part) => String(part ?? "").trim()).join(" · ")}</p>}
        {invalidFields.map((label) => <p key={label} role="alert" className="text-destructive">{label} is required.</p>)}
        {lowConfidence && <p className="text-warning">Low OCR confidence — review this value.</p>}
      </div>}
    </div>
  );
}