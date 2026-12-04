import { describe, expect, it } from 'vitest';
import { canPrintDmr, postedDmrReceipt, receiptReportMatches } from './receiptReports';

describe('M7 receipt reports and print eligibility', () => {
  const posted = { receipt_type: 'DMR', GateId: '00017', GateStatus: 'GR POSTED', MaterialDoc: '000500', MaterialDocYear: '2026', _Item: [{ ItemNo: '10', Material: 'MAT1', InvoiceQuantity: '12', AcceptedQuantity: '9' }] };
  it('prints a classified DMR only after SAP posting, retaining actual document and quantities', () => {
    expect(canPrintDmr(posted)).toBe(true);
    const receipt = postedDmrReceipt(posted, '00017', '_Item');
    expect(receipt.references).toEqual(['000500 / 2026']);
    expect(receipt.fields.dmr).toBe('00017');
    expect(receipt.items[0]).toMatchObject({ material: 'MAT1', invoiceQty: '12', acceptedQty: '9' });
  });
  it('defers DSR printing and excludes DER and Unknown from the DMR format', () => {
    for (const receipt_type of ['DSR', 'DER', 'Unknown']) expect(canPrintDmr({ ...posted, receipt_type })).toBe(false);
  });
  it('never prints an unposted or cancelled DMR', () => {
    expect(canPrintDmr({ ...posted, MaterialDoc: '0' })).toBe(false);
    expect(canPrintDmr({ ...posted, GateStatus: 'CANCELLED' })).toBe(false);
    expect(() => postedDmrReceipt({ ...posted, MaterialDoc: '' }, '00017')).toThrow();
  });
  it('separates pending, posted and cancelled reports using SAP state only', () => {
    expect(receiptReportMatches(posted, 'GRN posted')).toBe(true);
    expect(receiptReportMatches(posted, 'GRN pending')).toBe(false);
    expect(receiptReportMatches({ GateStatus: 'NEW' }, 'GRN pending')).toBe(true);
    expect(receiptReportMatches({ GateStatus: 'SES POSTED' }, 'GRN pending')).toBe(false);
    expect(receiptReportMatches({ ...posted, GateStatus: 'CANCELLED' }, 'GRN posted')).toBe(false);
    expect(receiptReportMatches({ ...posted, GateStatus: 'CANCELLED' }, 'Cancelled')).toBe(true);
    expect(receiptReportMatches({ GateStatus: ' custom ' }, 'All receipts')).toBe(true);
  });
});