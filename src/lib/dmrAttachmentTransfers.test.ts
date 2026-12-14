import { describe, expect, it } from 'vitest';
import { invoicePendingKey, movePendingInvoiceType, pendingInvoiceAttachment, setPendingInvoice } from './dmrAttachments';

function storage() {
  const values = new Map<string, string>();
  return {
    getItem: (key: string) => values.get(key) ?? null,
    setItem: (key: string, value: string) => { values.set(key, value); },
    removeItem: (key: string) => { values.delete(key); },
  };
}

describe('receipt attachment recovery', () => {
  it('isolates pending DMR, DSR and DER attachments and retains the legacy DMR key', () => {
    const store = storage();
    setPendingInvoice(store, 'user-1', { id: 'dmr-file', gateId: 'D1' }, 'DMR');
    setPendingInvoice(store, 'user-1', { id: 'dsr-file', gateId: 'S1' }, 'DSR');
    setPendingInvoice(store, 'user-1', { id: 'der-file', gateId: 'E1' }, 'DER');
    expect(invoicePendingKey('user-1')).toBe('dmr.invoicePending.v1:user-1');
    expect(pendingInvoiceAttachment(store, 'user-1', 'DMR')?.id).toBe('dmr-file');
    expect(pendingInvoiceAttachment(store, 'user-1', 'DSR')?.id).toBe('dsr-file');
    expect(pendingInvoiceAttachment(store, 'user-1', 'DER')?.id).toBe('der-file');
  });

  it('moves a pending attachment when switching tabs without overwriting another recovery', () => {
    const store = storage();
    setPendingInvoice(store, 'user-1', { id: 'dmr-file', gateId: 'D1' }, 'DMR');
    movePendingInvoiceType(store, 'user-1', 'DMR', 'DSR');
    expect(pendingInvoiceAttachment(store, 'user-1', 'DMR')).toBeNull();
    expect(pendingInvoiceAttachment(store, 'user-1', 'DSR')).toEqual({ id: 'dmr-file', gateId: 'D1' });
    setPendingInvoice(store, 'user-1', { id: 'der-file', gateId: 'E1' }, 'DER');
    movePendingInvoiceType(store, 'user-1', 'DSR', 'DER');
    expect(pendingInvoiceAttachment(store, 'user-1', 'DSR')?.id).toBe('dmr-file');
    expect(pendingInvoiceAttachment(store, 'user-1', 'DER')?.id).toBe('der-file');
  });
});
