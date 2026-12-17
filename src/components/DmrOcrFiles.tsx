import { useEffect, useState } from 'react';
import { Eye, ExternalLink, Paperclip } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';

export function DmrOcrFiles({ files, error }: { files: File[]; error: string }) {
  const [previews, setPreviews] = useState<{ file: File; url: string }[]>([]);
  const [viewed, setViewed] = useState<File | null>(null);
  const preview = previews.find(item => item.file === viewed);
  useEffect(() => {
    const next = files.map(file => ({ file, url: URL.createObjectURL(file) }));
    setPreviews(next);
    return () => next.forEach(({ url }) => URL.revokeObjectURL(url));
  }, [files]);

  if (!files.length) return null;
  return <section aria-label="OCR invoice files" className="mb-4 border-b pb-4">
    <h2 className="text-sm font-semibold">OCR invoice files</h2>
    <ul className="mt-2 space-y-2">{files.map((file, index) => {
      const url = previews.find(preview => preview.file === file)?.url;
      return <li key={index} className="flex min-w-0 flex-wrap items-center gap-2 text-sm">
        <Paperclip className="h-4 w-4 shrink-0" />
        <div className="min-w-0 flex-1"><p className="break-all">{file.name}</p><p className="text-xs text-muted-foreground">{(file.size / 1024).toFixed(0)} KB</p></div>
        {url && <div className="flex flex-wrap gap-2">
          <Button type="button" variant="outline" size="sm" aria-label={`View ${file.name} in popup`} onClick={() => setViewed(file)}><Eye className="h-4 w-4" />View in popup</Button>
          <Button type="button" variant="outline" size="sm" asChild>
            <a href={url} target="_blank" rel="noopener noreferrer" aria-label={`Open ${file.name} in new tab`}><ExternalLink className="h-4 w-4" />Open in new tab</a>
          </Button>
        </div>}
      </li>;
    })}</ul>
    {error && <p role="alert" className="mt-2 text-sm text-destructive">{error}</p>}
    <Dialog open={!!preview} onOpenChange={open => { if (!open) setViewed(null); }}>
      <DialogContent className="flex h-[85dvh] w-[calc(100vw-1.5rem)] max-w-5xl flex-col gap-3 p-4 sm:p-6">
        <DialogHeader className="pr-8">
          <DialogTitle className="break-all">{preview?.file.name}</DialogTitle>
          <DialogDescription>Read-only invoice preview. Your receipt entries remain unchanged.</DialogDescription>
        </DialogHeader>
        {preview && <>
          <div className="min-h-0 flex-1 overflow-auto rounded-md border bg-muted/30">
            {preview.file.type.startsWith('image/') ? <img src={preview.url} alt={preview.file.name} className="h-full w-full object-contain" />
              : <object data={preview.url} type="application/pdf" aria-label={`PDF preview of ${preview.file.name}`} className="h-full w-full">
                <p className="p-4 text-sm">This browser cannot display the PDF here. Use Open in new tab below.</p>
              </object>}
          </div>
          <div className="flex flex-wrap items-center justify-end gap-2">
            <p className="mr-auto text-xs text-muted-foreground">PDF not showing? Open it in a new tab.</p>
            <Button variant="outline" size="sm" asChild><a href={preview.url} target="_blank" rel="noopener noreferrer"><ExternalLink className="h-4 w-4" />Open in new tab</a></Button>
            <Button type="button" variant="outline" size="sm" onClick={() => setViewed(null)}>Close preview</Button>
          </div>
        </>}
      </DialogContent>
    </Dialog>
  </section>;
}