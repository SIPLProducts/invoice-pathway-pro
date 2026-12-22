import { useState } from 'react';
import { Paperclip } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '@/components/ui/tooltip';
import { DmrAttachmentsDialog } from './DmrAttachmentsDialog';

/** Render only for the loaded, screen-authorized receipt; viewing never edits it. */
export function InvoiceAttachmentsAction({ gateId }: { gateId: string }) {
  const [open, setOpen] = useState(false);
  return <>
    <TooltipProvider><Tooltip><TooltipTrigger asChild>
      <Button variant="outline" size="icon" aria-label={`Invoice attachments for ${gateId}`} onClick={() => setOpen(true)}>
        <Paperclip aria-hidden="true" className="h-4 w-4" />
      </Button>
    </TooltipTrigger><TooltipContent>Invoice attachments</TooltipContent></Tooltip></TooltipProvider>
    {open && <DmrAttachmentsDialog gateId={gateId} onClose={() => setOpen(false)} />}
  </>;
}