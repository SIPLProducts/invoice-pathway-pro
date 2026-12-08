import { useEffect, useRef, useState } from 'react';
import { Loader2, Printer } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip';
import { supabase } from '@/integrations/supabase/client';
import { getPath } from '@/lib/getPath';
import { buildGrnReprint, canReprintGrn } from '@/lib/grnReprint';
import { GATE_MAT_DOC_API, materialDocumentPath } from '@/lib/materialDocuments';
import { readSapConfigured } from '@/lib/sapConfiguredRead';
import type { SapApi } from '@/lib/sapApisStore';
import type { GrnReceipt } from '@/lib/grnReceipt';

export function GrnReprintButton({ row, gateId, childKey, apis, onPreview, compact = false }: {
  row: Record<string, unknown>; gateId: string; childKey?: string; apis: SapApi[]; onPreview: (receipt: GrnReceipt) => void; compact?: boolean;
}) {
  const [loading, setLoading] = useState(false);
  const pending = useRef<AbortController | null>(null);
  useEffect(() => () => { pending.current?.abort(); pending.current = null; }, []);
  if (!canReprintGrn(row)) return null;
  const reprint = async () => {
    if (pending.current) return;
    const controller = new AbortController();
    pending.current = controller;
    const timer = window.setTimeout(() => controller.abort(), 30000);
    setLoading(true);
    try {
      const api = apis.find(api => api.name === GATE_MAT_DOC_API && api.method === 'GET' && api.status === 'Active');
      if (!api) throw new Error('Activate Get Material Documents By Gate ID in SAP API Settings before reprinting.');
      const documents = await readSapConfigured(api, materialDocumentPath(api, gateId), controller.signal);
      // Only read the saved successful request; never prepare, claim or dispatch a posting.
      const result = await supabase.from('receipt_postings').select('state,documents,request_body')
        .eq('gate_id', gateId).eq('kind', 'GRN').eq('state', 'Posted').abortSignal(controller.signal);
      if (controller.signal.aborted) return;
      if (result.error) throw result.error;
      const receipt = buildGrnReprint(row, gateId, childKey, documents, result.data ?? []);
      onPreview(receipt);
    } catch (error) {
      if (controller.signal.aborted) {
        if (pending.current === controller) toast.error('GRN reprint timed out. Please try again.');
      } else {
        toast.error('Could not reprint GRN', { description: error instanceof Error ? error.message : String(getPath(error, 'message') ?? error) });
      }
    } finally {
      window.clearTimeout(timer);
      if (pending.current === controller) { pending.current = null; setLoading(false); }
    }
  };
  const label = loading ? 'Preparing GRN…' : 'Reprint GRN';
  const button = <Button variant="export" size={compact ? 'icon' : 'sm'} className={compact ? 'h-9 w-9' : undefined} disabled={loading} aria-busy={loading} onClick={() => void reprint()} aria-label={`${label} for DMR ${gateId}`}>
    {loading ? <Loader2 aria-hidden="true" className="h-4 w-4 animate-spin motion-reduce:animate-none" /> : <Printer aria-hidden="true" className="h-4 w-4" />}
    {!compact && (loading ? 'Preparing…' : 'Reprint GRN')}
  </Button>;
  if (!compact) return button;
  return <Tooltip>
    <TooltipTrigger asChild><span className="inline-flex" tabIndex={loading ? 0 : undefined} aria-label={loading ? label : undefined}>{button}</span></TooltipTrigger>
    <TooltipContent>{label}</TooltipContent>
  </Tooltip>;
}