import { useBrandLoading } from "@/hooks/useBrandLoading";
import { useEffect, useRef, useState } from 'react';
import { ShieldCheck } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { cancellationMessage, verifyGrnCancellation } from '@/lib/grnCancellation';
import { useAuth } from '@/lib/auth';
import { InfoIcon } from './InfoIcon';
import { MessageInfo } from './MessageInfo';

export function GrnCancellationButton({ gateId, disabled = false, onVerified }: { gateId: string; disabled?: boolean; onVerified?: () => void }) {
  const [busy, setBusy] = useState(false);
  useBrandLoading(busy, "Checking cancellation in SAP…", 10);
  const [result, setResult] = useState<{ success: boolean; reason: string } | null>(null);
  const lock = useRef(false);
  const currentGate = useRef(gateId);
  currentGate.current = gateId;
  useEffect(() => { setResult(null); setBusy(false); }, [gateId]);
  const { can } = useAuth();
  if (!can('grn_create', 'create') && !can('dmr', 'edit') && !can('approvals')) return null;
  async function verify() {
    if (lock.current || disabled) return;
    lock.current = true;
    setBusy(true);
    setResult(null);
    try { await verifyGrnCancellation(gateId); if (currentGate.current !== gateId) return; setResult({ success: true, reason: '' }); onVerified?.(); toast.success('Cancellation verified.', { id: `grn-cancellation-${gateId}` }); }
    catch (error) { if (currentGate.current !== gateId) return; const reason = error instanceof Error ? error.message : 'Cancellation could not be verified.'; setResult({ success: false, reason }); toast.error(cancellationMessage(reason).summary, { id: `grn-cancellation-${gateId}` }); }
    finally { lock.current = false; if (currentGate.current === gateId) setBusy(false); }
  }
  const message = result ? cancellationMessage(result.reason) : null;
  return <div className="min-w-0 space-y-2"><div className="flex items-center gap-1"><Button variant="outline" size="sm" disabled={busy || disabled} aria-busy={busy} onClick={() => void verify()}><ShieldCheck className="h-4 w-4" />{busy ? 'Checking cancellation…' : 'Check cancellation in SAP'}</Button>
    <InfoIcon label="Check cancellation in SAP"><p>Use only after the GRN has been cancelled in SAP or through Cancel Mat Doc.</p><p>This only checks SAP cancellation evidence. It does not cancel the GRN or post another GRN.</p><p>If confirmed, you can prepare a new manual request or submit a fresh approval round. If the GRN is active or evidence is unclear, reposting remains blocked.</p><p>To print a posted GRN, use All DMR → ⋮ → Reprint GRN.</p></InfoIcon></div>
    {result && <MessageInfo summary={result.success ? 'Cancellation verified.' : message?.summary ?? 'Could not check SAP cancellation.'} destructive={!result.success}>{result.success ? <p>You can prepare a new manual GRN request or submit a fresh approval round, subject to existing checks. Nothing has been reposted automatically.</p> : <><p>{message?.details}</p><p>{result.reason}</p></>}</MessageInfo>}
  </div>;
}