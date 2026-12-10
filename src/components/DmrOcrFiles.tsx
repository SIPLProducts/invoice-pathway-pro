import { useEffect, useState } from 'react';
import { Eye, Paperclip } from 'lucide-react';
import { Button } from '@/components/ui/button';

export function DmrOcrFiles({ files, error }: { files: File[]; error: string }) {
  const [previews, setPreviews] = useState<{ file: File; url: string }[]>([]);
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
      return <li key={index} className="flex min-w-0 items-center gap-2 text-sm">
        <Paperclip className="h-4 w-4 shrink-0" />
        <div className="min-w-0 flex-1"><p className="break-all">{file.name}</p><p className="text-xs text-muted-foreground">{(file.size / 1024).toFixed(0)} KB</p></div>
        {url && <Button type="button" variant="outline" size="sm" asChild>
          <a href={url} target="_blank" rel="noopener noreferrer" aria-label={`View ${file.name}`}><Eye className="h-4 w-4" />View</a>
        </Button>}
      </li>;
    })}</ul>
    {error && <p role="alert" className="mt-2 text-sm text-destructive">{error}</p>}
  </section>;
}