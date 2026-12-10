import { describe, expect, it } from 'vitest';
import { invoiceFileError } from './dmrInvoiceFileRules';
describe('DMR invoice files', () => {
  it('accepts a PDF at the existing 20 MB limit', () => {
    expect(invoiceFileError({ name: 'invoice.pdf', type: 'application/pdf', size: 20 * 1024 * 1024 })).toBe('');
    expect(invoiceFileError({ name: 'invoice.pdf', type: 'application/pdf', size: 20 * 1024 * 1024 + 1 })).toContain('20 MB');
  });
  it('rejects unsupported or empty files', () => {
    expect(invoiceFileError({ name: 'invoice.svg', type: 'image/svg+xml', size: 100 })).not.toBe('');
    expect(invoiceFileError({ name: 'invoice.pdf', type: 'application/pdf', size: 0 })).not.toBe('');
  });
  it.each(['application/pdf', 'image/jpeg', 'image/png', 'image/webp'])('accepts %s', type => {
    expect(invoiceFileError({ name: 'invoice', type, size: 100 })).toBe('');
  });
});
