import { useEffect, useMemo, useState } from "react";
import { Search } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

export function GateSearch({ ids, value, loading, disabled = false, onPick }: { ids: string[]; value: string; loading: boolean; disabled?: boolean; onPick: (id: string) => void }) {
  const [q, setQ] = useState(value);
  const [open, setOpen] = useState(false);
  const [hi, setHi] = useState(0);
  useEffect(() => setQ(value), [value]);
  const list = useMemo(() => ids.filter((id) => id.toLowerCase().includes(q.trim().toLowerCase())).slice(0, 50), [ids, q]);
  const choose = (id: string) => { onPick(id); setQ(id); setOpen(false); };
  const onKey = (e: React.KeyboardEvent) => {
    if (e.key === "ArrowDown") { e.preventDefault(); setOpen(true); setHi((i) => Math.min(i + 1, list.length - 1)); }
    else if (e.key === "ArrowUp") { e.preventDefault(); setHi((i) => Math.max(i - 1, 0)); }
    else if (e.key === "Escape") setOpen(false);
    else if (e.key === "Enter") {
      e.preventDefault();
      const exact = ids.find((id) => id === q.trim());
      const pick = exact ?? (open ? list[hi] : undefined);
      if (pick) choose(pick); else if (q.trim()) toast.error(`Gate ID ${q.trim()} not found`);
    }
  };
  return (
    <div className="relative">
      <Search className="pointer-events-none absolute left-2 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
      <Input
        className="h-9 bg-background pl-8 font-mono text-foreground"
        placeholder={loading ? "Loading Gate IDs…" : "Search or enter Gate ID"}
        aria-label="Gate ID"
        value={q}
        disabled={loading || disabled}
        onChange={(e) => { setQ(e.target.value); setOpen(true); setHi(0); }}
        onFocus={() => setOpen(true)}
        onBlur={() => setTimeout(() => setOpen(false), 150)}
        onKeyDown={onKey}
      />
      {open && !loading && !disabled && (
        <div className="absolute z-50 mt-1 max-h-60 w-full overflow-auto rounded-md border bg-popover p-1 text-popover-foreground shadow-lg">
          {list.length === 0 ? <p className="px-2 py-1.5 text-xs text-muted-foreground">No matching Gate ID</p> :
            list.map((id, i) => (
              <Button key={id} type="button" variant="ghost" onMouseDown={(e) => e.preventDefault()} onClick={() => choose(id)} onMouseEnter={() => setHi(i)}
                className={`flex w-full justify-start rounded px-2 py-1.5 text-left font-mono text-sm ${i === hi ? "bg-accent text-accent-foreground" : ""}`}>{id}</Button>
            ))}
        </div>
      )}
    </div>
  );
}

