import { ChevronDown, RotateCcw } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { toggleSelection } from '@/lib/multiSelectFilter';
import { cn } from '@/lib/utils';

interface Option { value: string; label: string; disabled?: boolean }
interface Props {
  label: string;
  allLabel: string;
  options: Option[];
  value: string[];
  onChange: (value: string[]) => void;
  className?: string;
}

export function MultiSelectFilter({ label, allLabel, options, value, onChange, className }: Props) {
  const enabled = options.filter(option => !option.disabled).map(option => option.value);
  const allChecked = enabled.length > 0 && enabled.every(item => value.includes(item));
  const mixed = !allChecked && enabled.some(item => value.includes(item));
  const summary = value.length === 0 ? allLabel : value.length === 1
    ? options.find(option => option.value === value[0])?.label ?? value[0]
    : `${label.replace(/^User | filter$/g, '')} (${value.length})`;
  return <Popover>
    <PopoverTrigger asChild>
      <Button variant="outline" aria-label={label} className={cn('h-9 w-44 justify-between font-normal', className)}>
        <span className="min-w-0 truncate">{summary}</span><ChevronDown className="h-4 w-4 shrink-0 text-muted-foreground" />
      </Button>
    </PopoverTrigger>
    <PopoverContent align="start" className="w-64 max-w-[calc(100vw-2rem)] p-2">
      <label className="flex cursor-pointer items-center gap-2 border-b px-2 py-2 text-sm font-medium">
        <Checkbox aria-label={`Select all ${label}`} disabled={!enabled.length} checked={allChecked ? true : mixed ? 'indeterminate' : false} onCheckedChange={() => onChange(allChecked ? [] : enabled)} />Select all
      </label>
      <div className="max-h-56 overflow-y-auto py-1">
        {options.map(option => <label key={option.value} className={cn('flex items-center gap-2 rounded-md px-2 py-2 text-sm hover:bg-muted', option.disabled ? 'cursor-not-allowed opacity-50' : 'cursor-pointer')}>
          <Checkbox aria-label={option.label} disabled={option.disabled} checked={value.includes(option.value)} onCheckedChange={() => onChange(toggleSelection(value, option.value))} />
          <span className="min-w-0 break-words">{option.label}</span>
        </label>)}
        {!options.length && <p className="px-2 py-2 text-sm text-muted-foreground">No options available</p>}
      </div>
      <Button variant="ghost" size="sm" className="w-full justify-start border-t" disabled={!value.length} onClick={() => onChange([])}><RotateCcw className="h-4 w-4" />Clear filters</Button>
    </PopoverContent>
  </Popover>;
}