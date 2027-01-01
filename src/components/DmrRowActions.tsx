import { useState } from 'react';
import { Link } from 'react-router-dom';
import { ClipboardCheck, Eye, History, MoreVertical, Paperclip, Printer } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip';
import { GrnReprintButton } from '@/components/GrnReprintButton';
import type { SapApi } from '@/lib/sapApisStore';
import type { GrnReceipt } from '@/lib/grnReceipt';
import { MessageInfo } from './MessageInfo';

export function DmrRowActions({ row, gateId, displayAvailable, childKey, apis, onHistory, onAttachments, onPreview, onSubmitApproval, inline = false, disabled = false, onPrintDmr }: {
  row: Record<string, unknown>; gateId: string; displayAvailable: boolean; childKey?: string;
  apis: SapApi[]; onHistory: () => void; onAttachments?: () => void; onPreview: (receipt: GrnReceipt) => void; onSubmitApproval: () => void;
  inline?: boolean; disabled?: boolean; onPrintDmr?: () => void;
}) {
  const [open, setOpen] = useState(false);
  const [reprintError, setReprintError] = useState('');
  const actions = <>
      <div className="flex flex-wrap items-center gap-2">
        {(displayAvailable || disabled) && <Tooltip>
          <TooltipTrigger asChild>{disabled ? <Button variant="outline" size="icon" className="h-9 w-9" disabled aria-label="Display DMR"><Eye aria-hidden="true" /></Button> : <Button variant="outline" size="icon" className="h-9 w-9" asChild>
            <Link aria-label="Display DMR" to={`/dmr/${encodeURIComponent(gateId)}`} onClick={() => setOpen(false)}><Eye aria-hidden="true" /></Link>
          </Button>}</TooltipTrigger>
          <TooltipContent>Display DMR</TooltipContent>
        </Tooltip>}
        <Tooltip>
          <TooltipTrigger asChild><Button variant="outline" size="icon" className="h-9 w-9" disabled={disabled} aria-label="History" onClick={() => { setOpen(false); onHistory(); }}><History aria-hidden="true" /></Button></TooltipTrigger>
          <TooltipContent>History</TooltipContent>
        </Tooltip>
        {onAttachments && <Tooltip><TooltipTrigger asChild><Button variant="outline" size="icon" className="h-9 w-9" disabled={disabled} aria-label="Invoice attachments" onClick={() => { setOpen(false); onAttachments(); }}><Paperclip aria-hidden="true" /></Button></TooltipTrigger><TooltipContent>Invoice attachments</TooltipContent></Tooltip>}
        <Tooltip>
          <TooltipTrigger asChild><Button variant="outline" size="icon" className="h-9 w-9" disabled={disabled} aria-label="Submit for approval" onClick={() => { setOpen(false); onSubmitApproval(); }}><ClipboardCheck aria-hidden="true" /></Button></TooltipTrigger>
          <TooltipContent>Submit for approval</TooltipContent>
        </Tooltip>
        {!disabled && <GrnReprintButton compact row={row} gateId={gateId} childKey={childKey} apis={apis} onError={setReprintError} onPreview={receipt => { setOpen(false); onPreview(receipt); }} />}
        {onPrintDmr && <Tooltip><TooltipTrigger asChild><Button variant="export" size="icon" className="h-9 w-9" disabled={disabled} aria-label="Print DMR" onClick={onPrintDmr}><Printer aria-hidden="true" /></Button></TooltipTrigger><TooltipContent>Print DMR</TooltipContent></Tooltip>}
      </div>
      {reprintError && <MessageInfo summary="GRN reprint unavailable."><p>{reprintError}</p><p>No SAP posting or cancellation was sent.</p></MessageInfo>}
  </>;
  if (inline) return <div role="group" aria-label={disabled ? "Selected DMR actions" : `DMR ${gateId} actions`} className="space-y-2">{actions}</div>;
  return <Popover open={open} onOpenChange={setOpen}>
    <Tooltip><TooltipTrigger asChild><PopoverTrigger asChild>
      <Button variant="outline" size="icon" className="h-9 w-9" aria-label={`Actions for DMR ${gateId}`}><MoreVertical aria-hidden="true" /></Button>
    </PopoverTrigger></TooltipTrigger><TooltipContent>Actions</TooltipContent></Tooltip>
    <PopoverContent forceMount align="end" aria-label={`DMR ${gateId} actions`} className="w-auto max-w-[calc(100vw-2rem)] space-y-2 p-2 data-[state=closed]:hidden" onKeyDownCapture={event => { if (event.key === 'Escape') setOpen(false); }}>
      {actions}
    </PopoverContent>
  </Popover>;
}