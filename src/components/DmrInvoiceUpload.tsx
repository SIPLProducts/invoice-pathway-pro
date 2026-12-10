import { useRef } from 'react';
import { Paperclip, Upload, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { INVOICE_ACCEPT } from '@/lib/dmrInvoiceFileRules';
export function DmrInvoiceUpload({ file, disabled, error, onChange }: { file: File | null; disabled: boolean; error: string; onChange: (file: File | null) => Promise<void> }) {
  const input = useRef<HTMLInputElement>(null);
  return <section aria-label="Invoice attachment" className="mb-4 border-b pb-4">
    <div className="flex flex-wrap items-center gap-3">
      <h2 className="text-sm font-semibold">Invoice attachment</h2>
      <input ref={input} type="file" accept={INVOICE_ACCEPT} aria-label="Upload invoice attachment" className="hidden" disabled={disabled}
        onChange={e => { void onChange(e.target.files?.[0] ?? null); e.target.value = ''; }} />
      <Button type="button" variant="upload" size="sm" disabled={disabled} onClick={() => input.current?.click()}><Upload className="h-4 w-4" />{file ? 'Replace invoice' : 'Upload invoice'}</Button>
      {file && <><span className="flex min-w-0 max-w-full items-center gap-2 text-sm"><Paperclip className="h-4 w-4 shrink-0" /><span className="break-all">{file.name} · {(file.size / 1024).toFixed(0)} KB</span></span>
        <Button type="button" variant="ghost" size="icon" disabled={disabled} aria-label="Remove invoice" title="Remove invoice" onClick={() => void onChange(null)}><X className="h-4 w-4" /></Button></>}
    </div>
    {error && <p role="alert" className="mt-2 text-sm text-destructive">{error}</p>}
  </section>;
}
