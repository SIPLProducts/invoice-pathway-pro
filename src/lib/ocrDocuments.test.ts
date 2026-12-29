import { describe, expect, it } from 'vitest';
import { PDFDocument } from 'pdf-lib';
import { checkOcrSize, composeOcrDocument, moveInvoicePage, optimizeOcrPdf, OCR_PDF_OPTIMIZE_THRESHOLD } from './ocrDocuments';
async function pdfFile(name: string, widths: number[]) {
  const doc = await PDFDocument.create(); widths.forEach(w => doc.addPage([w, 100]));
  const bytes = await doc.save(); const f = new File([new Uint8Array(bytes).buffer], name, { type: 'application/pdf' });
  Object.defineProperty(f, 'arrayBuffer', { value: async () => bytes.buffer }); return f;
}
describe('ordered invoice OCR', () => {
  it('keeps a single original unchanged', async () => { const f = await pdfFile('one.pdf', [101]); expect(await composeOcrDocument([f])).toBe(f); });
  it('combines all PDF pages in selected file order', async () => {
    const a = await pdfFile('a.pdf', [101, 102]); const b = await pdfFile('b.pdf', [201]);
    const combined = await composeOcrDocument([b, a]);
    const bytes = await new Promise<ArrayBuffer>(resolve => { const r = new FileReader(); r.onload = () => resolve(r.result as ArrayBuffer); r.readAsArrayBuffer(combined); });
    const doc = await PDFDocument.load(bytes); expect(doc.getPages().map(p => p.getWidth())).toEqual([201, 101, 102]);
  });
  it('moves only the selected page without mutating originals', () => { const pages = ['a', 'b', 'c']; expect(moveInvoicePage(pages, 1, -1)).toEqual(['b', 'a', 'c']); expect(pages).toEqual(['a', 'b', 'c']); });
  it('blocks OCR above the existing base64 request cap', () => { expect(() => checkOcrSize(22_500_000)).not.toThrow(); expect(() => checkOcrSize(22_500_001)).toThrow('too large'); });
  it('leaves small PDFs and non-PDF originals unchanged', async () => {
    const small = await pdfFile('small.pdf', [100]);
    expect(small.size).toBeLessThan(OCR_PDF_OPTIMIZE_THRESHOLD);
    expect(await optimizeOcrPdf(small)).toBe(small);
    const image = new File([new Uint8Array(OCR_PDF_OPTIMIZE_THRESHOLD + 1)], 'original.jpg', { type: 'image/jpeg' });
    expect(await optimizeOcrPdf(image)).toBe(image);
  });
});
