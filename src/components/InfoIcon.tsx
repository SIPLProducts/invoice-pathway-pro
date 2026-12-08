import type { ReactNode } from 'react';
import { Info } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';

export function InfoIcon({ label, children }: { label: string; children: ReactNode }) {
  return <Popover><PopoverTrigger asChild><Button variant="ghost" size="icon" className="h-8 w-8 shrink-0" aria-label={`Information: ${label}`} title={`About ${label}`}><Info className="h-4 w-4" aria-hidden="true" /></Button></PopoverTrigger>
    <PopoverContent align="start" className="max-h-[min(60dvh,var(--radix-popover-content-available-height))] w-80 max-w-[calc(100vw-2rem)] overflow-auto break-words text-sm leading-relaxed"><div className="space-y-3">{children}</div></PopoverContent>
  </Popover>;
}