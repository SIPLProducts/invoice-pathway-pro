import { PDFDocument } from 'pdf-lib';
import { invoiceFileError } from './dmrInvoiceFileRules';
export const OCR_MAX_BASE64 = 30_000_000;
export function checkOcrSize(size: number) {
  if (Math.ceil(size / 3) * 4 > OCR_MAX_BASE64) throw new Error('Selected invoice pages are too large for OCR. Remove a page or use smaller files.');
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
  if (files.length === 1) { checkOcrSize(files[0].size); return files[0]; }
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
  const bytes = await pdf.save(); checkOcrSize(bytes.length);
  return new File([new Uint8Array(bytes).buffer], 'invoice-pages.pdf', { type: 'application/pdf' });
}
export function moveInvoicePage<T>(pages: T[], index: number, offset: number): T[] {
  const target = index + offset; if (index < 0 || index >= pages.length || target < 0 || target >= pages.length) return pages;
  const copy = [...pages]; [copy[index], copy[target]] = [copy[target], copy[index]]; return copy;
}
