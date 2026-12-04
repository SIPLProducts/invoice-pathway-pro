import { describe, expect, it } from 'vitest';
import { receiptTypeLabel, receiptEditable, receiptMatches, receiptDocumentSummary } from './receiptWorklist';
describe('M4 worklist rules', () => {
  it.each(['DMR','DSR','DER'])('keeps %s type', type => expect(receiptTypeLabel(type)).toBe(type));
  it('unclassified receipts are Unknown', () => expect(receiptTypeLabel(undefined)).toBe('Unknown'));
  it.each(['GR Posted','SES Posted','Cancelled'])('locks %s', status => expect(receiptEditable({ GateStatus: status })).toBe(false));
  it('open SAP receipts remain editable', () => expect(receiptEditable({ GateStatus: 'Open' })).toBe(true));
  it('combines type and actual SAP status', () => {
    const row = { receipt_type: 'DSR', GateStatus: 'SES POSTED' };
    expect(receiptMatches(row, 'DSR', 'SES Posted')).toBe(true);
    expect(receiptMatches(row, 'DMR', 'SES Posted')).toBe(false);
    expect(receiptMatches(row, 'DSR', 'Open')).toBe(false);
    expect(receiptMatches(row, 'All', 'All')).toBe(true);
  });
  it('does not invent Open for unknown SAP status', () => expect(receiptMatches({}, 'Unknown', 'Open')).toBe(false));
  it('history stores document identifiers only', () => expect(receiptDocumentSummary([{MaterialDoc:'123', encrypted_key:'secret', Vendor:'private'}])).toEqual({documents:[{material_doc:'123'}]}));
});
