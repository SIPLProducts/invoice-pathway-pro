import { useState } from 'react';
import { Link } from 'react-router-dom';
import { ClipboardCheck, Eye, History, MoreVertical } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip';
import { GrnReprintButton } from '@/components/GrnReprintButton';
import type { SapApi } from '@/lib/sapApisStore';
import type { GrnReceipt } from '@/lib/grnReceipt';

export function DmrRowActions({ row, gateId, displayAvailable, childKey, apis, onHistory, onPreview }: {
  row: Record<string, unknown>; gateId: string; displayAvailable: boolean; childKey?: string;
  apis: SapApi[]; onHistory: () => void; onPreview: (receipt: GrnReceipt) => void;
}) {
  const [open, setOpen] = useState(false);
  return <Popover open={open} onOpenChange={setOpen}>
    <Tooltip>
      <TooltipTrigger asChild><PopoverTrigger asChild>
        <Button variant="outline" size="icon" className="h-9 w-9" aria-label={`Actions for DMR ${gateId}`}>
          <MoreVertical aria-hidden="true" />
        </Button>
      </PopoverTrigger></TooltipTrigger>
      <TooltipContent>Actions</TooltipContent>
    </Tooltip>
    <PopoverContent forceMount align="end" aria-label={`DMR ${gateId} actions`} className="w-auto p-2 data-[state=closed]:hidden" onKeyDownCapture={event => { if (event.key === 'Escape') setOpen(false); }}>
      <div className="flex items-center gap-2">
        {displayAvailable && <Tooltip>
          <TooltipTrigger asChild><Button variant="outline" size="icon" className="h-9 w-9" asChild>
            <Link aria-label="Display DMR" to={`/dmr/${encodeURIComponent(gateId)}`} onClick={() => setOpen(false)}><Eye aria-hidden="true" /></Link>
          </Button></TooltipTrigger>
          <TooltipContent>Display DMR</TooltipContent>
        </Tooltip>}
        <Tooltip>
          <TooltipTrigger asChild><Button variant="outline" size="icon" className="h-9 w-9" aria-label="History" onClick={() => { setOpen(false); onHistory(); }}><History aria-hidden="true" /></Button></TooltipTrigger>
          <TooltipContent>History</TooltipContent>
        </Tooltip>
        <Tooltip>
          <TooltipTrigger asChild><Button variant="outline" size="icon" className="h-9 w-9" asChild>
            <Link aria-label="Approve" to={`/approvals?gate=${encodeURIComponent(gateId)}`} onClick={() => setOpen(false)}><ClipboardCheck aria-hidden="true" /></Link>
          </Button></TooltipTrigger>
          <TooltipContent>Approve</TooltipContent>
        </Tooltip>
        <GrnReprintButton compact row={row} gateId={gateId} childKey={childKey} apis={apis} onPreview={receipt => { setOpen(false); onPreview(receipt); }} />
      </div>
    </PopoverContent>
  </Popover>;
}