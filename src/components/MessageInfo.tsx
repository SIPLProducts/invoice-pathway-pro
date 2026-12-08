import type { ReactNode } from 'react';
import { InfoIcon } from './InfoIcon';

export function MessageInfo({ summary, children, destructive = true }: { summary: string; children: ReactNode; destructive?: boolean }) {
  return <div className="flex min-w-0 items-center gap-1.5">
    <p role={destructive ? 'alert' : 'status'} className={`min-w-0 break-words text-sm ${destructive ? 'text-destructive' : 'text-muted-foreground'}`}>{summary}</p>
    <InfoIcon label={summary}>{children}</InfoIcon>
  </div>;
}