import { CheckCheck, ChevronDown, ListX } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';

export interface CheckboxOption { value: string; label: string; disabled?: boolean; removable?: boolean }
interface Props {
  label: string;
  placeholder: string;
  options: CheckboxOption[];
  value: string[];
  onChange: (value: string[]) => void;
  disabled?: boolean;
  triggerProps?: Pick<React.ButtonHTMLAttributes<HTMLButtonElement>, 'id' | 'aria-describedby' | 'aria-invalid' | 'className'>;
}

export function CheckboxMultiSelect({ label, placeholder, options, value, onChange, disabled, triggerProps }: Props) {
  const enabled = options.filter(option => !option.disabled).map(option => option.value);
  const checkedCount = enabled.filter(id => value.includes(id)).length;
  const allChecked = enabled.length > 0 && checkedCount === enabled.length;
  const summary = value.length === 1 ? options.find(option => option.value === value[0])?.label ?? placeholder
    : value.length ? `${value.length} selected` : placeholder;
  return <Popover>
    <PopoverTrigger asChild>
      <Button variant="outline" aria-label={label} disabled={disabled} {...triggerProps} className={`w-full min-w-0 justify-between font-normal ${triggerProps?.className ?? ''}`}>
        <span className="truncate text-left">{summary}</span><ChevronDown className="h-4 w-4 shrink-0 text-muted-foreground" />
      </Button>
    </PopoverTrigger>
    <PopoverContent align="start" side="bottom" collisionPadding={12} className="w-[--radix-popover-trigger-width] max-w-[calc(100vw-2rem)] max-h-[var(--radix-popover-content-available-height)] overflow-y-auto p-2">
      <div className="flex flex-wrap items-center gap-1 border-b pb-2">
        <Checkbox aria-label={`All ${label}`} disabled={!enabled.length} checked={allChecked ? true : checkedCount ? 'indeterminate' : false} onCheckedChange={() => onChange(allChecked ? value.filter(id => !enabled.includes(id)) : [...new Set([...value, ...enabled])])} />
        <Button type="button" variant="ghost" size="sm" disabled={!enabled.length || allChecked} onClick={() => onChange([...new Set([...value, ...enabled])])}><CheckCheck className="h-4 w-4" />Select all</Button>
        <Button type="button" variant="ghost" size="sm" disabled={!value.length} onClick={() => onChange([])}><ListX className="h-4 w-4" />Unselect all</Button>
      </div>
      <div className="max-h-56 overflow-y-auto pt-1">
        {options.map(option => <label key={option.value} className="flex items-center gap-2 rounded-md px-2 py-2 text-sm hover:bg-muted">
          <Checkbox aria-label={`${option.label} — ${label}`} checked={value.includes(option.value)} disabled={option.disabled && !(option.removable && value.includes(option.value))} onCheckedChange={() => onChange(value.includes(option.value) ? value.filter(id => id !== option.value) : [...value, option.value])} />
          <span className="min-w-0 break-words">{option.label}</span>
        </label>)}
        {!options.length && <p className="px-2 py-2 text-sm text-muted-foreground">No options available.</p>}
      </div>
    </PopoverContent>
  </Popover>;
}