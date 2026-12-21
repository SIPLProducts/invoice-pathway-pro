import { useState } from 'react';
import { Check, ChevronDown } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { Command, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList } from '@/components/ui/command';
import type { DmrPlantOption } from '@/lib/dmrPlants';

/** Search the complete admin choices without turning unavailable plants into assignments. */
export function HierarchyPlantSelect({ options, value, onChange, disabled }: {
  options: DmrPlantOption[]; value: string; onChange: (value: string) => void; disabled: boolean;
}) {
  const [open, setOpen] = useState(false);
  const selected = options.find(option => option.value === value);
  return <Popover open={open && !disabled} onOpenChange={setOpen}>
    <PopoverTrigger asChild>
      <Button type="button" variant="outline" role="combobox" aria-label="Hierarchy plant" aria-expanded={open && !disabled}
        disabled={disabled} className="w-64 max-w-full justify-between font-normal">
        <span className="truncate">{selected?.label ?? 'Select plant'}</span><ChevronDown className="h-4 w-4 shrink-0" />
      </Button>
    </PopoverTrigger>
    <PopoverContent align="start" collisionPadding={12} className="w-[--radix-popover-trigger-width] max-w-[calc(100vw-2rem)] overflow-hidden p-0">
      <Command label="Search hierarchy plants" filter={(_value, search, keywords) =>
        (keywords ?? []).some(keyword => keyword.toLowerCase().includes(search.trim().toLowerCase())) ? 1 : 0}>
        <CommandInput aria-label="Search hierarchy plants" placeholder="Search plant code or name…" />
        <CommandList aria-label="Hierarchy plants" className="max-h-[min(18rem,calc(var(--radix-popover-content-available-height)-4rem))] overflow-y-auto">
          <CommandEmpty>No matching plants.</CommandEmpty>
          <CommandGroup>
            {options.map(option => <CommandItem key={option.value} value={option.value} keywords={[option.code, option.label]}
              disabled={option.disabled || !option.id} onSelect={() => {
                if (option.disabled || !option.id) return;
                onChange(option.value); setOpen(false);
              }}>
              <Check className={`mr-2 h-4 w-4 shrink-0 ${value === option.value ? 'opacity-100' : 'opacity-0'}`} />
              <span className="break-words">{option.label}</span>
            </CommandItem>)}
          </CommandGroup>
        </CommandList>
      </Command>
    </PopoverContent>
  </Popover>;
}