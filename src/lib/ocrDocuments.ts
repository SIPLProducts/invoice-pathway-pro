import { PDFDocument } from 'pdf-lib';
import { invoiceFileError } from './dmrInvoiceFileRules';
export const OCR_MAX_BASE64 = 30_000_000;
export function checkOcrSize(size: number) {
  if (Math.ceil(size / 3) * 4 > OCR_MAX_BASE64) throw new Error('Selected invoice pages are too large for OCR. Remove a page or use smaller files.');
}

export const OCR_PDF_OPTIMIZE_THRESHOLD = 2 * 1024 * 1024;
export const OCR_PAGE_LONG_EDGE = 2400;
/** An OCR-only copy: originals stay untouched for preview and private attachments. */
export async function optimizeOcrPdf(file: File): Promise<File> {
  if (file.type !== 'application/pdf' || file.size < OCR_PDF_OPTIMIZE_THRESHOLD) return file;
  let source: Awaited<ReturnType<typeof import('pdfjs-dist')['getDocument']>['promise']> | undefined;
  try {
    const pdfjs = await import('pdfjs-dist');
    const worker = await import('pdfjs-dist/build/pdf.worker.min.mjs?url');
    pdfjs.GlobalWorkerOptions.workerSrc = worker.default;
    source = await pdfjs.getDocument({ data: new Uint8Array(await file.arrayBuffer()) }).promise;
    const output = await PDFDocument.create();
    for (let index = 1; index <= source.numPages; index++) {
      const page = await source.getPage(index);
      const natural = page.getViewport({ scale: 1 });
      const viewport = page.getViewport({ scale: OCR_PAGE_LONG_EDGE / Math.max(natural.width, natural.height) });
      const canvas = document.createElement('canvas');
      canvas.width = Math.ceil(viewport.width); canvas.height = Math.ceil(viewport.height);
      try {
        const context = canvas.getContext('2d'); if (!context) return file;
        await page.render({ canvasContext: context, viewport, background: 'rgb(255,255,255)' }).promise;
        const blob = await new Promise<Blob | null>(resolve => canvas.toBlob(resolve, 'image/jpeg', 0.9));
        if (!blob) return file;
        const image = await output.embedJpg(await blob.arrayBuffer());
        output.addPage([natural.width, natural.height]).drawImage(image, { x: 0, y: 0, width: natural.width, height: natural.height });
      } finally { canvas.width = 0; canvas.height = 0; page.cleanup(); }
    }
    const bytes = await output.save();
    // Never enlarge uploads or drop pages to meet the request cap.
    return bytes.length < file.size
      ? new File([new Uint8Array(bytes).buffer], file.name, { type: file.type }) : file;
  } catch {
    // Compression is optional: unreadable/unsupported PDFs use the original path.
    return file;
  } finally { await source?.destroy(); }
}
async function webpToPng(file: File) {
  const bitmap = await createImageBitmap(file);
  try {
    const canvas = document.createElement('canvas'); canvas.width = bitmap.width; canvas.height = bitmap.height;
    const ctx = canvas.getContext('2d'); if (!ctx) throw new Error('Image conversion is unavailable.');
    ctx.drawImage(bitmap, 0, 0);
    const blob = await new Promise<Blob>((resolve, reject) => canvas.toBlob(b => b ? resolve(b) : reject(new Error('Image conversion failed.')), 'image/png'));
    return new Uint8Array(await blob.arrayBuffer());
  } finally { bitmap.close(); }
}
export async function composeOcrDocument(files: File[]): Promise<File> {
  if (!files.length) throw new Error('Pick a photo or PDF first');
  for (const file of files) { const error = invoiceFileError(file); if (error) throw new Error(error); }
  if (files.length === 1) { const prepared = await optimizeOcrPdf(files[0]); checkOcrSize(prepared.size); return prepared; }
  const pdf = await PDFDocument.create();
  for (const file of files) {
    try {
      const bytes = new Uint8Array(await file.arrayBuffer());
      if (file.type === 'application/pdf') {
        const source = await PDFDocument.load(bytes);
        for (const page of await pdf.copyPages(source, source.getPageIndices())) pdf.addPage(page);
      } else {
        const image = file.type === 'image/jpeg' ? await pdf.embedJpg(bytes) : await pdf.embedPng(file.type === 'image/webp' ? await webpToPng(file) : bytes);
        const page = pdf.addPage([image.width, image.height]); page.drawImage(image, { x: 0, y: 0, width: image.width, height: image.height });
      }
    } catch { throw new Error(`Cannot read ${file.name}. Use an unprotected PDF or a valid image.`); }
  }
  const bytes = await pdf.save();
  const prepared = await optimizeOcrPdf(new File([new Uint8Array(bytes).buffer], 'invoice-pages.pdf', { type: 'application/pdf' }));
  checkOcrSize(prepared.size); return prepared;
}
export function moveInvoicePage<T>(pages: T[], index: number, offset: number): T[] {
  const target = index + offset; if (index < 0 || index >= pages.length || target < 0 || target >= pages.length) return pages;
  const copy = [...pages]; [copy[index], copy[target]] = [copy[target], copy[index]]; return copy;
}
