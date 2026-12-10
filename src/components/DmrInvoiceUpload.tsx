import { useRef } from 'react';
import { Camera, Paperclip, Plus, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { INVOICE_ACCEPT } from '@/lib/dmrInvoiceFileRules';
export function DmrInvoiceUpload({ files, disabled, error, onAdd, onRemove }: { files: File[]; disabled: boolean; error: string; onAdd: (files: File[]) => Promise<void>; onRemove: (file: File) => Promise<void> }) {
  const input = useRef<HTMLInputElement>(null); const camera = useRef<HTMLInputElement>(null);
  const select = (e: React.ChangeEvent<HTMLInputElement>) => { void onAdd(Array.from(e.target.files ?? [])); e.target.value = ''; };
  return <section aria-label="Invoice attachments" className="mb-4 border-b pb-4">
    <div className="flex flex-wrap items-center gap-3">
      <h2 className="text-sm font-semibold">Invoice attachments</h2>
      <input ref={input} type="file" multiple accept={INVOICE_ACCEPT} aria-label="Upload invoice attachment" className="hidden" disabled={disabled} onChange={select} />
      <input ref={camera} type="file" accept="image/jpeg,image/png,image/webp" capture="environment" aria-label="Take attachment photo" className="hidden" disabled={disabled} onChange={select} />
      <Button type="button" variant="upload" size="sm" disabled={disabled} onClick={() => input.current?.click()}><Plus className="h-4 w-4" />Upload invoice</Button>
      <Button type="button" variant="outline" size="sm" disabled={disabled} onClick={() => camera.current?.click()}><Camera className="h-4 w-4" />Take Photo</Button>
    </div>
    <ul className="mt-2 space-y-1">{files.map((file, index) => <li key={index} className="flex min-w-0 items-center gap-2 text-sm"><Paperclip className="h-4 w-4 shrink-0" /><span className="min-w-0 flex-1 break-all">{file.name} · {(file.size / 1024).toFixed(0)} KB</span><Button type="button" variant="ghost" size="icon" disabled={disabled} aria-label={`Remove invoice ${index + 1}`} title="Remove invoice" onClick={() => void onRemove(file)}><X className="h-4 w-4" /></Button></li>)}</ul>
    {error && <p role="alert" className="mt-2 text-sm text-destructive">{error}</p>}
  </section>;
}
