import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { PostedGrnCancelButton } from '@/components/PostedGrnCancelButton';
import type { Posting } from '@/lib/receiptPosting';
const mocks = vi.hoisted(() => ({ access: vi.fn(), cancel: vi.fn(), changed: vi.fn(), busy: vi.fn(), verify: vi.fn() }));
vi.mock('@/lib/receiptGrnCancellation', () => ({ receiptGrnCancellationAccess: mocks.access, cancelReceiptGrn: mocks.cancel }));
vi.mock('@/lib/grnCancellation', () => ({ verifyGrnCancellation: mocks.verify }));
vi.mock('@/lib/userScope', () => ({ useUserScope: () => null, scopeKey: () => '' }));
vi.mock('@/lib/sapApisStore', () => ({ useSapApis: () => [{ name:'Cancel Mat Doc Against DMR', endpoint:"/sap/service/0001/GateHeader('{gate_id}')/cancelGoodsReceipt", status:'Active', method:'POST' }] }));
const job = { id:'grn', gate_id:'2007260107', kind:'GRN', state:'Posted', endpoint:"/sap/service/0001/GateHeader('{gate_id}')/postGoodsReceipt", documents:[{ material_doc:'5000001882', material_doc_year:'2026' }], updated_at:'2026-12-11T09:00:00+00:00' } as unknown as Posting;
beforeEach(() => { vi.clearAllMocks(); mocks.access.mockResolvedValue({allowed:true,reason:''}); mocks.cancel.mockResolvedValue({ok:true,verified:true}); mocks.verify.mockResolvedValue(undefined); });
afterEach(cleanup);
function show(value = job, disabled = false) { return render(<PostedGrnCancelButton job={value} approvalRound={1} disabled={disabled} onBusyChange={mocks.busy} onChanged={mocks.changed} />); }
describe('assigned Approver GRN cancellation', () => {
  it('offers cancellation using server authorization without general GRN permission and requires confirmation', async () => {
    show(); const button = screen.getByRole('button',{name:'Cancel GRN'});
    await waitFor(() => expect(button).toBeEnabled()); expect(mocks.cancel).not.toHaveBeenCalled();
    fireEvent.click(button); expect(screen.getByRole('alertdialog')).toBeVisible();
    expect(mocks.cancel).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole('button',{name:'Yes, cancel GRN'}));
    await waitFor(() => expect(mocks.cancel).toHaveBeenCalledWith(job,1));
    expect(mocks.changed).toHaveBeenCalledTimes(1); expect(mocks.busy.mock.calls).toEqual([[true],[false]]);
  });
  it('keeps an unrelated role disabled and cannot dispatch cancellation', async () => {
    mocks.access.mockResolvedValue({allowed:false,reason:'Assigned Approver required.'}); show();
    await waitFor(() => expect(mocks.access).toHaveBeenCalled());
    await waitFor(() => expect(screen.getByRole('button',{name:'Cancel GRN'})).toBeDisabled());
    fireEvent.click(screen.getByRole('button',{name:'Cancel GRN'})); expect(mocks.cancel).not.toHaveBeenCalled();
  });
  it('does not cancel when the user keeps the GRN', async () => {
    show(); await waitFor(() => expect(screen.getByRole('button',{name:'Cancel GRN'})).toBeEnabled());
    fireEvent.click(screen.getByRole('button',{name:'Cancel GRN'})); fireEvent.click(screen.getByRole('button',{name:'Keep GRN'})); expect(mocks.cancel).not.toHaveBeenCalled();
  });
  it('blocks overlapping clicks and holds an unverified result', async () => {
    let finish: ((value: unknown) => void) | undefined;
    mocks.cancel.mockImplementation(() => new Promise(resolve => { finish = resolve; })); show();
    await waitFor(() => expect(screen.getByRole('button',{name:'Cancel GRN'})).toBeEnabled());
    fireEvent.click(screen.getByRole('button',{name:'Cancel GRN'})); const yes = screen.getByRole('button',{name:'Yes, cancel GRN'}); fireEvent.click(yes); fireEvent.click(yes);
    expect(mocks.cancel).toHaveBeenCalledTimes(1); finish?.({ok:true,verified:false,warning:'Verification required'});
    await waitFor(() => expect(screen.getByRole('button',{name:'Cancel GRN'})).toBeEnabled());
    fireEvent.click(screen.getByRole('button',{name:'Cancel GRN'}));
    fireEvent.click(screen.getByRole('button',{name:'Yes, cancel GRN'}));
    await waitFor(() => expect(mocks.verify).toHaveBeenCalledWith('2007260107'));
    expect(mocks.cancel).toHaveBeenCalledTimes(1);
  });
  it('blocks missing original references before cancellation', async () => {
    show({...job, documents:[{material_doc:'5000001882',material_doc_year:'0'}]});
    await waitFor(() => expect(mocks.access).toHaveBeenCalled()); expect(screen.getByRole('button',{name:'Cancel GRN'})).toBeDisabled(); expect(mocks.cancel).not.toHaveBeenCalled();
  });
  it.each(['Prepared','Uncertain','Cancelled'])('does not dispatch a %s GRN', async state => { show({...job,state}); expect(screen.queryByRole('button',{name:'Cancel GRN'})).toBeNull(); expect(mocks.cancel).not.toHaveBeenCalled(); });
});

it('recovers an earlier uncertain cancellation without sending another SAP cancellation', async () => {
  mocks.access.mockResolvedValue({allowed:false,reason:'Check cancellation in SAP before another attempt.'});
  show();
  await waitFor(() => expect(screen.getByRole('button',{name:'Cancel GRN'})).toBeEnabled());
  fireEvent.click(screen.getByRole('button',{name:'Cancel GRN'}));
  fireEvent.click(screen.getByRole('button',{name:'Yes, cancel GRN'}));
  await waitFor(() => expect(mocks.verify).toHaveBeenCalledWith('2007260107'));
  expect(mocks.cancel).not.toHaveBeenCalled();
  expect(mocks.changed).toHaveBeenCalledTimes(1);
});
it('keeps an uncertain cancellation locked when SAP verification fails', async () => {
  mocks.access.mockResolvedValue({allowed:false,reason:'Check cancellation in SAP before another attempt.'});
  mocks.verify.mockRejectedValue(new Error('SAP reversal is not confirmed.'));
  show();
  await waitFor(() => expect(screen.getByRole('button',{name:'Cancel GRN'})).toBeEnabled());
  fireEvent.click(screen.getByRole('button',{name:'Cancel GRN'}));
  fireEvent.click(screen.getByRole('button',{name:'Yes, cancel GRN'}));
  await waitFor(() => expect(mocks.verify).toHaveBeenCalledTimes(1));
  expect(mocks.cancel).not.toHaveBeenCalled();
  expect(mocks.changed).not.toHaveBeenCalled();
});
it('allows a new confirmed cancellation after a definite SAP rejection when the server authorizes retry', async () => {
  mocks.cancel.mockResolvedValueOnce({ok:false,verified:false,error:'SAP rejected cancellation (400).'});
  show();
  await waitFor(() => expect(screen.getByRole('button',{name:'Cancel GRN'})).toBeEnabled());
  fireEvent.click(screen.getByRole('button',{name:'Cancel GRN'}));
  fireEvent.click(screen.getByRole('button',{name:'Yes, cancel GRN'}));
  await waitFor(() => expect(mocks.access).toHaveBeenCalledTimes(2));
  await waitFor(() => expect(screen.getByRole('button',{name:'Cancel GRN'})).toBeEnabled());
  fireEvent.click(screen.getByRole('button',{name:'Cancel GRN'}));
  fireEvent.click(screen.getByRole('button',{name:'Yes, cancel GRN'}));
  await waitFor(() => expect(mocks.cancel).toHaveBeenCalledTimes(2));
  expect(mocks.verify).not.toHaveBeenCalled();
});
