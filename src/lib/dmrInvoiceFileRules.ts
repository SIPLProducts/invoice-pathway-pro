export const INVOICE_MAX_BYTES = 20 * 1024 * 1024;
export const INVOICE_MIME_TYPES = ['application/pdf', 'image/jpeg', 'image/png', 'image/webp'];
export const INVOICE_ACCEPT = '.pdf,.jpg,.jpeg,.png,.webp';
export function invoiceFileError(file: Pick<File, 'size' | 'type' | 'name'>): string {
  if (!INVOICE_MIME_TYPES.includes(file.type)) return 'Choose a PDF, JPEG, PNG, or WebP invoice.';
  if (file.size <= 0) return 'The invoice file is empty.';
  if (file.size > INVOICE_MAX_BYTES) return 'Invoice files must be 20 MB or smaller.';
  if (!file.name || file.name.length > 255) return 'Invoice filename must be 1–255 characters.';
  return '';
}
