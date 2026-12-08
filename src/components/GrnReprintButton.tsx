import { useEffect, useRef, useState } from 'react';
import { Loader2, Printer } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip';
import { supabase } from '@/integrations/supabase/client';
import { getPath } from '@/lib/getPath';
import { buildGrnReprint, canReprintGrn } from '@/lib/grnReprint';
import { GATE_MAT_DOC_API, materialDocumentPath } from '@/lib/materialDocuments';
import { readSapConfigured } from '@/lib/sapConfiguredRead';
import type { SapApi } from '@/lib/sapApisStore';
import type { GrnReceipt } from '@/lib/grnReceipt';
import { MessageInfo } from './MessageInfo';

export function GrnReprintButton({ row, gateId, childKey, apis, onPreview, onError, compact = false }: {
  row: Record<string, unknown>; gateId: string; childKey?: string; apis: SapApi[]; onPreview: (receipt: GrnReceipt) => void; onError?: (message: string) => void; compact?: boolean;
}) {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const pending = useRef<AbortController | null>(null);
  const current = useRef({ row, gateId });
  current.current = { row, gateId };
  const eligible = canReprintGrn(row);
  useEffect(() => { setError(''); setLoading(false); return () => { pending.current?.abort(); pending.current = null; }; }, [gateId, eligible]);
  if (!eligible) return null;
  const reprint = async () => {
    if (pending.current || !canReprintGrn(current.current.row) || current.current.gateId !== gateId) return;
    const controller = new AbortController();
    pending.current = controller;
    const timer = window.setTimeout(() => controller.abort(), 30000);
    setLoading(true);
    setError(''); onError?.('');
    try {
      const api = apis.find(api => api.name === GATE_MAT_DOC_API && api.method === 'GET' && api.status === 'Active');
      if (!api) throw new Error('Activate Get Material Documents By Gate ID in SAP API Settings before reprinting.');
      const documents = await readSapConfigured(api, materialDocumentPath(api, gateId), controller.signal);
      // Only read the saved successful request; never prepare, claim or dispatch a posting.
      const result = await supabase.from('receipt_postings').select('state,documents,request_body,updated_at')
        .eq('gate_id', gateId).eq('kind', 'GRN').eq('state', 'Posted').abortSignal(controller.signal);
      if (controller.signal.aborted || current.current.gateId !== gateId || !canReprintGrn(current.current.row)) return;
      if (result.error) throw result.error;
      const receipt = buildGrnReprint(current.current.row, gateId, childKey, documents, result.data ?? []);
      onPreview(receipt);
    } catch (error) {
      if (pending.current === controller && current.current.gateId === gateId && canReprintGrn(current.current.row)) {
        const message = controller.signal.aborted ? 'GRN reprint timed out. Please try again.' : error instanceof Error ? error.message : String(getPath(error, 'message') ?? error);
        setError(message); onError?.(message);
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
  const control = compact ? <Tooltip>
    <TooltipTrigger asChild><span className="inline-flex" tabIndex={loading ? 0 : undefined} aria-label={loading ? label : undefined}>{button}</span></TooltipTrigger>
    <TooltipContent>{label}</TooltipContent>
  </Tooltip> : button;
  return <>{control}{error && !onError && <MessageInfo summary="GRN reprint unavailable."><p>{error}</p><p>No SAP posting or cancellation was sent.</p></MessageInfo>}</>;
}