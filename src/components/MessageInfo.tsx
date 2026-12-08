import type { ReactNode } from 'react';
import { Info } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';

export function MessageInfo({ summary, children, destructive = true }: { summary: string; children: ReactNode; destructive?: boolean }) {
  return <div className="flex min-w-0 items-center gap-1.5">
    <p role={destructive ? 'alert' : 'status'} className={`min-w-0 break-words text-sm ${destructive ? 'text-destructive' : 'text-muted-foreground'}`}>{summary}</p>
    <Popover><PopoverTrigger asChild><Button variant="ghost" size="icon" className="h-8 w-8 shrink-0" aria-label={`Information: ${summary}`} title="More information"><Info className="h-4 w-4" aria-hidden="true" /></Button></PopoverTrigger>
      <PopoverContent align="start" className="max-h-[60dvh] w-80 max-w-[calc(100vw-2rem)] overflow-auto break-words text-sm leading-relaxed"><div className="space-y-3">{children}</div></PopoverContent>
    </Popover>
  </div>;
}