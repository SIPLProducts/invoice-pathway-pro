import { useEffect, useState } from "react";
import { format } from "date-fns";
import { CalendarIcon, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Calendar } from "@/components/ui/calendar";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { isAllowedReceivedDate, receivedDateRange } from "@/lib/dmrReceivedDate";
import { vehicleCalendarDate, vehicleDateLabel } from "@/lib/dmrVehicleDateTime";

export function DmrReceivedDateField({ value, onChange, fieldKey, invalid, describedBy, className, lowConfidence }: {
  value: unknown;
  onChange: (value: string) => void;
  fieldKey: string;
  invalid: boolean;
  describedBy?: string;
  className: string;
  lowConfidence: boolean;
}) {
  const [open, setOpen] = useState(false);
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const refresh = () => setNow(new Date());
    const timer = window.setInterval(refresh, 30_000);
    window.addEventListener("focus", refresh);
    return () => { window.clearInterval(timer); window.removeEventListener("focus", refresh); };
  }, []);
  const selected = vehicleCalendarDate(value);
  const { today } = receivedDateRange(now);
  const filled = String(value ?? "").trim() !== "";
  return <div className="flex min-w-0 items-center gap-1">
    <Popover open={open} onOpenChange={(next) => { setNow(new Date()); setOpen(next); }}>
      <PopoverTrigger asChild>
        <Button type="button" variant="outline" aria-label="Received Date"
          aria-invalid={invalid} aria-describedby={describedBy}
          data-dmr-field={fieldKey} data-filled={filled} data-low-confidence={lowConfidence || undefined}
          className={`${className} portal-input flex-1 justify-start font-normal`}>
          <CalendarIcon className="h-4 w-4 shrink-0" />
          <span className="min-w-0 truncate">{filled ? vehicleDateLabel(value) : "Pick a date"}</span>
        </Button>
      </PopoverTrigger>
      <PopoverContent align="start" className="w-auto max-w-[calc(100vw-1rem)] p-0">
        <Calendar mode="single" selected={selected} defaultMonth={today} today={today}
          disabled={(date) => !isAllowedReceivedDate(date, now)} initialFocus
          className="pointer-events-auto p-3"
          onSelect={(date) => {
            if (!date || !isAllowedReceivedDate(date)) return;
            onChange(format(date, "yyyy-MM-dd"));
            setOpen(false);
          }} />
      </PopoverContent>
    </Popover>
    {filled && <Button type="button" variant="ghost" size="icon" className="h-8 w-6 shrink-0"
      aria-label="Clear Received Date" title="Clear Received Date" onClick={() => onChange("")}>
      <X className="h-3 w-3" />
    </Button>}
  </div>;
}