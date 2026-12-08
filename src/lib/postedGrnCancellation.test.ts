import { describe, expect, it, vi } from 'vitest';
import type { SapApi } from './sapApisStore';
import { canCancelPostedGrn, cancellationNeedsVerification, clearCancellationAttempt, dispatchGrnCancellation, postedGrnCancelApi } from './postedGrnCancellation';
import { cancellationMessage } from './grnCancellation';

const endpoint = "/sap/service/0001/GateHeader('{gate_id}')/postGoodsReceipt";
const cancel = { name: 'Cancel Mat Doc Against DMR', endpoint: endpoint.replace('postGoodsReceipt', 'cancelGoodsReceipt'), method: 'POST', status: 'Active' } as SapApi;
describe('posted approval GRN cancellation', () => {
  it('requires existing GRN write permission, not approval permission alone', () => {
    expect(canCancelPostedGrn({ kind: 'GRN', state: 'Posted' }, false)).toBe(false);
    expect(canCancelPostedGrn({ kind: 'GRN', state: 'Posted' }, true)).toBe(true);
  });
  it.each(['Prepared', 'InFlight', 'Uncertain', 'Cancelled'])('does not cancel a %s GRN', state => {
    expect(canCancelPostedGrn({ kind: 'GRN', state }, true)).toBe(false);
  });
  it('does not offer GRN cancellation for SES', () => expect(canCancelPostedGrn({ kind: 'SES', state: 'Posted' }, true)).toBe(false));
  it('uses only the configured active POST on the original service', () => {
    const other = { ...cancel, endpoint: cancel.endpoint.replace('/service/', '/other/') };
    expect(postedGrnCancelApi([other, cancel], endpoint)).toBe(cancel);
    expect(() => postedGrnCancelApi([other], endpoint)).toThrow();
    expect(() => postedGrnCancelApi([{ ...cancel, status: 'Inactive' }], endpoint)).toThrow();
    expect(() => postedGrnCancelApi([{ ...cancel, method: 'GET' }], endpoint)).toThrow();
    expect(() => postedGrnCancelApi([cancel, { ...cancel, name: 'Duplicate' }], endpoint)).toThrow();
  });
  it('dispatches once and blocks overlapping clicks and success retries', async () => {
    const send = vi.fn(async () => ({ ok: true, documents: [{ material_doc: '5000001837', material_doc_year: '2026' }] }));
    const first = dispatchGrnCancellation('once', send);
    await expect(dispatchGrnCancellation('once', send)).rejects.toThrow();
    await first;
    await expect(dispatchGrnCancellation('once', send)).rejects.toThrow();
    expect(send).toHaveBeenCalledTimes(1);
    clearCancellationAttempt('once');
  });
  it.each([undefined, 408, 500])('requires verification after uncertain HTTP %s without retry', async httpStatus => {
    const send = vi.fn(async () => ({ ok: false, httpStatus }));
    await dispatchGrnCancellation(`uncertain-${httpStatus}`, send);
    expect(cancellationNeedsVerification(`uncertain-${httpStatus}`)).toBe(true);
    await expect(dispatchGrnCancellation(`uncertain-${httpStatus}`, send)).rejects.toThrow();
    expect(send).toHaveBeenCalledTimes(1);
  });
  it('permits a new confirmed attempt after a definite SAP rejection', async () => {
    const send = vi.fn(async () => ({ ok: false, httpStatus: 400 }));
    await dispatchGrnCancellation('rejection', send);
    expect(cancellationNeedsVerification('rejection')).toBe(false);
    await dispatchGrnCancellation('rejection', send);
    expect(send).toHaveBeenCalledTimes(2);
  });
  it('does not classify missing or conflicting evidence as confirmed cancellation', () => {
    expect(cancellationMessage('SAP has not confirmed one unambiguous reversal for the original GRN.').kind).toBe('unconfirmed');
    expect(cancellationMessage('SAP shows an active or conflicting material document; reposting remains blocked.').kind).toBe('conflicting');
    expect(cancellationMessage('SAP cancellation verification failed (HTTP 500); posting remains blocked.').kind).toBe('unavailable');
  });
});