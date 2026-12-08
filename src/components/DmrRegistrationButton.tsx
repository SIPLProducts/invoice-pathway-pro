import { useState } from 'react';
import { ClipboardCheck } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from '@/components/ui/dialog';
import { useAuth } from '@/lib/auth';
import { registrationCommand, type DmrRegistrationPreview } from '@/lib/dmrRegistration';
import { notifyReceiptUpdate } from '@/lib/receiptUpdates';
import { MessageInfo } from './MessageInfo';
import { toast } from 'sonner';

export function DmrRegistrationButton({ onRegistered }: { onRegistered: () => void }) {
  const { isMaster } = useAuth();
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [preview, setPreview] = useState<DmrRegistrationPreview | null>(null);
  const [error, setError] = useState('');
  if (!isMaster) return null;
  async function loadPreview() {
    if (busy) return;
    setOpen(true); setBusy(true); setError(''); setPreview(null);
    try { setPreview(await registrationCommand({ action: 'preview' })); }
    catch (e) { setError(e instanceof Error ? e.message : 'Registration preview unavailable.'); }
    finally { setBusy(false); }
  }
  async function register() {
    if (!preview || busy || preview.count === 0) return;
    setBusy(true); setError('');
    try {
      const result = await registrationCommand({ action: 'register', previewId: preview.previewId });
      notifyReceiptUpdate(); onRegistered(); setOpen(false); setPreview(null);
      toast.success(`${result.registered} existing ${result.registered === 1 ? 'receipt' : 'receipts'} registered as DMR`);
    } catch (e) { setError(e instanceof Error ? e.message : 'Registration failed.'); }
    finally { setBusy(false); }
  }
  return <>
    <Button variant="outline" size="sm" disabled={busy} onClick={() => void loadPreview()}><ClipboardCheck className="h-4 w-4" aria-hidden="true" />Register existing DMRs</Button>
    <Dialog open={open} onOpenChange={value => { if (!busy) { setOpen(value); if (!value) { setPreview(null); setError(''); } } }}><DialogContent className="max-h-[85dvh] max-w-xl overflow-auto"><DialogHeader><DialogTitle>Register existing DMRs</DialogTitle><DialogDescription>{busy && !preview ? 'Checking SAP receipts…' : preview ? `${preview.count} ${preview.count === 1 ? 'receipt' : 'receipts'} without a saved type` : 'Registration preview'}</DialogDescription></DialogHeader>
      <MessageInfo summary="App registration only" destructive={false}><p>Only currently unclassified SAP receipts in this preview will be registered as DMR. Existing DMR, DSR, and DER types remain unchanged.</p><p>This does not create, submit, approve, post, or cancel any SAP document. Existing SAP creator and creation date remain unchanged.</p><p>After registration, reopen the receipt and submit for approval. Your plant assignment and the configured DMR approval levels still apply.</p></MessageInfo>
      {error && <MessageInfo summary="Registration could not be completed"><p>{error}</p><p>No SAP writes were sent. Check the information above, then preview again if the list or settings changed.</p></MessageInfo>}
      {preview && (preview.count ? <ul aria-label="Receipts to register" className="max-h-48 overflow-auto rounded-md border p-3 text-sm">{preview.gateIds.map(id => <li key={id}>{id}</li>)}</ul> : <p className="text-sm text-muted-foreground">No unclassified receipts to register.</p>)}
      <div className="flex flex-wrap justify-end gap-2"><Button variant="outline" disabled={busy} onClick={() => setOpen(false)}>Close</Button>{error && <Button variant="outline" disabled={busy} onClick={() => void loadPreview()}>Preview again</Button>}<Button variant="success" disabled={busy || !preview || preview.count === 0 || !!error} onClick={() => void register()}>{busy && preview ? 'Registering…' : 'Confirm registration'}</Button></div>
    </DialogContent></Dialog>
  </>;
}