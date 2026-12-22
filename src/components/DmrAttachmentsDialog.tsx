import { useEffect, useRef, useState } from 'react';
import { Download, Eye, Paperclip } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { downloadInvoice, invoiceViewUrl, loadInvoiceAttachments, type InvoiceAttachment } from '@/lib/dmrAttachments';
export function DmrAttachmentsDialog({ gateId, onClose }: { gateId: string; onClose: () => void }) {
  const mounted = useRef(true);
  const [preview, setPreview] = useState<{ url: string; row: InvoiceAttachment } | null>(null);
  useEffect(() => { mounted.current = true; return () => { mounted.current = false; }; }, []);
  useEffect(() => { return () => { if (preview) URL.revokeObjectURL(preview.url); }; }, [preview]);
  const [rows, setRows] = useState<InvoiceAttachment[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);
  const [version, setVersion] = useState(0);
  const [busy, setBusy] = useState<string | null>(null);
  const [downloaded, setDownloaded] = useState<string | null>(null);
  useEffect(() => {
    let active = true; setLoading(true); setError(false);
    loadInvoiceAttachments(gateId).then(data => { if (active) setRows(data); }).catch(() => { if (active) setError(true); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [gateId, version]);
  const view = async (row: InvoiceAttachment) => {
    if (busy) return;
    setBusy(row.id);
    try {
      const url = await invoiceViewUrl(row);
      if (mounted.current) setPreview({ url, row });
      else URL.revokeObjectURL(url);
    } catch { if (mounted.current) toast.error('Invoice could not be opened. Retry or use Download.'); }
    finally { setBusy(null); }
  };
  const download = async (row: InvoiceAttachment) => {
    if (busy) return; setBusy(row.id); setDownloaded(null);
    try { await downloadInvoice(row); setDownloaded(row.id); }
    catch { toast.error('Invoice download failed. Retry.'); }
    finally { setBusy(null); }
  };
  return <Dialog open onOpenChange={open => !open && onClose()}><DialogContent className={`max-h-[85dvh] overflow-auto ${preview ? 'max-w-5xl' : ''}`}>
    <DialogHeader><DialogTitle>Invoice attachments — {gateId}</DialogTitle><DialogDescription>Saved invoices</DialogDescription></DialogHeader>
    {preview ? <section aria-label="Invoice preview" className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2"><p className="break-all font-medium">{preview.row.file_name}</p><Button variant="outline" onClick={() => setPreview(null)}>Back to attachments</Button></div>
      {preview.row.mime_type.startsWith('image/') ? <img src={preview.url} alt={preview.row.file_name} className="mx-auto max-h-[60dvh] max-w-full object-contain" /> : <iframe title={`Invoice preview — ${preview.row.file_name}`} src={preview.url} className="h-[60dvh] w-full rounded-md border" />}
      <Button variant="export" disabled={!!busy} onClick={() => void download(preview.row)}><Download className="h-4 w-4" />{busy === preview.row.id ? 'Preparing…' : downloaded === preview.row.id ? 'Download started' : 'Download'}</Button>
    </section> : loading ? <p role="status">Loading attachments…</p> : error ? <div role="alert"><p>Attachments could not be loaded.</p><Button variant="outline" onClick={() => setVersion(v => v + 1)}>Retry</Button></div> : !rows.length ? <p className="text-sm text-muted-foreground">No invoice attachments saved for this receipt.</p> :
      <ul className="space-y-3">{rows.map(row => <li key={row.id} className="border-b pb-3">
        <div className="flex min-w-0 items-start gap-2"><Paperclip className="mt-1 h-4 w-4 shrink-0" /><div className="min-w-0"><p className="break-all font-medium">{row.file_name}</p><p className="text-xs text-muted-foreground">{new Date(row.created_at).toLocaleString()} · {(row.size_bytes / 1024).toFixed(0)} KB</p></div></div>
        <div className="mt-2 flex flex-wrap gap-2"><Button variant="outline" size="sm" disabled={!!busy} onClick={() => void view(row)}><Eye className="h-4 w-4" />View</Button>
          <Button variant="export" size="sm" disabled={!!busy} onClick={() => void download(row)}><Download className="h-4 w-4" />{busy === row.id ? 'Preparing…' : downloaded === row.id ? 'Download started' : 'Download'}</Button></div>
      </li>)}</ul>}
  </DialogContent></Dialog>;
}
