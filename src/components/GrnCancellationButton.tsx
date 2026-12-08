import { useState } from 'react';
import { ShieldCheck } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { verifyGrnCancellation } from '@/lib/grnCancellation';
import { useAuth } from '@/lib/auth';

export function GrnCancellationButton({ gateId, disabled = false, onVerified }: { gateId: string; disabled?: boolean; onVerified?: () => void }) {
  const [busy, setBusy] = useState(false);
  const { can } = useAuth();
  if (!can('grn', 'create') && !can('dmr', 'edit')) return null;
  async function verify() {
    if (busy || disabled) return;
    setBusy(true);
    try { await verifyGrnCancellation(gateId); onVerified?.(); toast.success('SAP cancellation verified. A new GRN request can be prepared or submitted for approval.'); }
    catch (error) { toast.error(error instanceof Error ? error.message : 'Cancellation could not be verified.'); }
    finally { setBusy(false); }
  }
  return <Button variant="outline" size="sm" disabled={busy || disabled} aria-busy={busy} onClick={() => void verify()}><ShieldCheck className="h-4 w-4" />{busy ? 'Verifying cancellation…' : 'Verify cancellation for reposting'}</Button>;
}