import { describe, expect, it } from 'vitest';
import { capturedInvoiceValue, completeInvoiceLines, resolveInvoiceTotal, invoiceFinalAmount, invoiceCharges, missingSavedInvoiceTotal, configuredInvoiceTotals, invoiceNumber } from './invoiceTotals';
import { buildGateCreatePayload } from './gateCreatePayload';
import { dmrOcrFields } from './dmrEntryForm';
import { saveDmrDraft, loadDmrDraft } from './dmrDraft';

describe('document invoice totals', () => {
  it.each([
    ['UltraTech', 162183.01, { igst: 29192.95, other_charges: 0.04 }, 191376],
    ['Sagar Cements', 173213.41, { sgst: 15589.21, cgst: 15589.21, other_charges: 0.17 }, 204392],
  ])('keeps printed %s base and payable totals distinct', (_name, base, charges, final) => {
    const header = { __invoiceTotalCapture: base, ...charges };
    const resolved = resolveInvoiceTotal(header, true, 0);
    expect(resolved).toMatchObject({ base, total: final, missing: false });
    expect(buildGateCreatePayload({ ...charges, TotalInvoiceValue: resolved.base, TotalAmount: resolved.total }, [{ Material: 'CEMENT' }])).toMatchObject({ TotalInvoiceValue: base, TotalAmount: final });
    expect(buildGateCreatePayload({ TotalInvoiceValue: base }, [{ Material: 'CEMENT' }])._Item).toEqual([{ Material: 'CEMENT', StorageLocation: '' }]);
  });
  it('requests a document total even without a configured total and avoids duplicate normalized fields', () => {
    expect(dmrOcrFields([], []).headerFields).toEqual(expect.arrayContaining([expect.objectContaining({ key: 'TotalInvoiceValue', type: 'number' })]));
    const fields = dmrOcrFields([{ key: 'total_invoice_value', label: 'Base', type: 'number' }], []).headerFields;
    expect(fields.filter(field => field.key.toLowerCase().replace(/_/g, '') === 'totalinvoicevalue')).toHaveLength(1);
    expect(capturedInvoiceValue({ total_invoice_value: '₹1,62,183.01' })).toBe(162183.01);
  });
  it('does not hide failed capture using even a complete calculated line total', () => {
    expect(resolveInvoiceTotal({ __invoiceTotalCapture: '' }, true, 500)).toMatchObject({ missing: true, base: undefined });
    expect(resolveInvoiceTotal({ __invoiceTotalCapture: '', __invoiceTotalManual: 700, igst: 10 }, true, 500)).toMatchObject({ missing: false, base: 700, total: 710 });
  });
  it('keeps zero distinct from missing and rejects invalid or negative values', () => {
    expect(resolveInvoiceTotal({ __invoiceTotalCapture: 0 }, true, 100).base).toBe(0);
    for (const value of ['', null, undefined, -1, 'NaN', Infinity, false, '12abc']) expect(invoiceNumber(value)).toBeUndefined();
    expect(invoiceNumber('1,200.50')).toBe(1200.5);
  });
  it('keeps manual creation calculated and never overrides it with OCR-only state', () => {
    expect(resolveInvoiceTotal({ __invoiceTotalCapture: 900 }, false, 500).base).toBe(500);
  });
  it('requires complete lines for a comparison without fabricating missing amounts', () => {
    expect(completeInvoiceLines([{ InvoiceValue: 10 }, {}])).toBeUndefined();
    expect(completeInvoiceLines([{ InvoiceValue: 0 }, { Quantity: 2, Rate: 5 }])).toBe(10);
  });
  it('counts charge aliases only once', () => {
    expect(invoiceCharges({ sgst: 10, SgstAmount: 10, cgst: 20, FreightCharges: 3 })).toBe(33);
    expect(invoiceFinalAmount(100, 33)).toBe(133);
    expect(invoiceCharges({ OtherCharges: -0.04 })).toBe(-0.04);
  });
  it('maps custom configured total keys without adding unconfigured writes', () => {
    expect(configuredInvoiceTotals({}, [{ key: 'total_invoice_value', type: 'number' }, { key: 'total_amount', type: 'number' }] as any, 50, 60)).toEqual({ total_invoice_value: 50, total_amount: 60 });
    expect(configuredInvoiceTotals({}, [], 50, 60)).toEqual({});
  });
  it('does not label all legitimate zeros as failed OCR', () => {
    expect(missingSavedInvoiceTotal({ TotalInvoiceValue: 0, TotalAmount: 0 }, [{}])).toBe(false);
    expect(missingSavedInvoiceTotal({ TotalInvoiceValue: 0, TotalAmount: 10, IgstAmount: 10 }, [{ Material: 'CEMENT' }])).toBe(true);
    expect(missingSavedInvoiceTotal({ TotalInvoiceValue: 0, TotalAmount: 10, IgstAmount: 10 }, [{ InvoiceValue: 50 }])).toBe(true);
    expect(missingSavedInvoiceTotal({ TotalInvoiceValue: 0, TotalAmount: 10, IgstAmount: 10 }, [])).toBe(true);
    expect(missingSavedInvoiceTotal({ TotalInvoiceValue: 50, TotalAmount: 60, IgstAmount: 10 }, [])).toBe(false);
    expect(missingSavedInvoiceTotal({ TotalInvoiceValue: 0, TotalAmount: 60, IgstAmount: 10 }, [])).toBe(false);
  });
  it.each(['DMR', 'DSR', 'DER'] as const)('retains failed capture and confirmed manual value in %s drafts', type => {
    const data = new Map<string, string>();
    const store = { getItem: (key: string) => data.get(key) ?? null, setItem: (key: string, value: string) => { data.set(key, value); }, removeItem: (key: string) => { data.delete(key); } };
    const header = { __invoiceTotalCapture: '', __invoiceTotalManual: 162183.01 };
    saveDmrDraft(store, 'USER', { version: 1, id: '1', apiName: 'Create', savedAt: '', header, items: [], lowConfidence: [], ocrApplied: true }, type);
    expect(resolveInvoiceTotal(loadDmrDraft(store, 'USER', type)!.header, true, 0).base).toBe(162183.01);
  });
});
