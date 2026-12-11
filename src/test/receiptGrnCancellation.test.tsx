import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { PostedGrnCancelButton } from '@/components/PostedGrnCancelButton';
import type { Posting } from '@/lib/receiptPosting';
const mocks = vi.hoisted(() => ({ access: vi.fn(), cancel: vi.fn(), changed: vi.fn(), busy: vi.fn() }));
vi.mock('@/lib/receiptGrnCancellation', () => ({ receiptGrnCancellationAccess: mocks.access, cancelReceiptGrn: mocks.cancel }));
vi.mock('@/lib/userScope', () => ({ useUserScope: () => null, scopeKey: () => '' }));
vi.mock('@/lib/sapApisStore', () => ({ useSapApis: () => [{ name:'Cancel Mat Doc Against DMR', endpoint:"/sap/service/0001/GateHeader('{gate_id}')/cancelGoodsReceipt", status:'Active', method:'POST' }] }));
const job = { id:'grn', gate_id:'2007260107', kind:'GRN', state:'Posted', endpoint:"/sap/service/0001/GateHeader('{gate_id}')/postGoodsReceipt", documents:[{ material_doc:'5000001882', material_doc_year:'2026' }], updated_at:'2026-12-11T09:00:00+00:00' } as unknown as Posting;
beforeEach(() => { vi.clearAllMocks(); mocks.access.mockResolvedValue({allowed:true,reason:''}); mocks.cancel.mockResolvedValue({ok:true,verified:true}); });
afterEach(cleanup);
function show(value = job, disabled = false) { return render(<PostedGrnCancelButton job={value} approvalRound={1} disabled={disabled} onBusyChange={mocks.busy} onChanged={mocks.changed} />); }
describe('assigned Approver GRN cancellation', () => {
  it('offers cancellation using server authorization without general GRN permission and requires confirmation', async () => {
    show(); const button = screen.getByRole('button',{name:'Cancel GRN in SAP'});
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
    await waitFor(() => expect(screen.getByRole('button',{name:'Cancel GRN in SAP'})).toBeDisabled());
    fireEvent.click(screen.getByRole('button',{name:'Cancel GRN in SAP'})); expect(mocks.cancel).not.toHaveBeenCalled();
  });
  it('does not cancel when the user keeps the GRN', async () => {
    show(); await waitFor(() => expect(screen.getByRole('button',{name:'Cancel GRN in SAP'})).toBeEnabled());
    fireEvent.click(screen.getByRole('button',{name:'Cancel GRN in SAP'})); fireEvent.click(screen.getByRole('button',{name:'Keep GRN'})); expect(mocks.cancel).not.toHaveBeenCalled();
  });
  it('blocks overlapping clicks and holds an unverified result', async () => {
    let finish: ((value: unknown) => void) | undefined;
    mocks.cancel.mockImplementation(() => new Promise(resolve => { finish = resolve; })); show();
    await waitFor(() => expect(screen.getByRole('button',{name:'Cancel GRN in SAP'})).toBeEnabled());
    fireEvent.click(screen.getByRole('button',{name:'Cancel GRN in SAP'})); const yes = screen.getByRole('button',{name:'Yes, cancel GRN'}); fireEvent.click(yes); fireEvent.click(yes);
    expect(mocks.cancel).toHaveBeenCalledTimes(1); finish?.({ok:true,verified:false,warning:'Verification required'});
    await waitFor(() => expect(screen.getByRole('button',{name:'Cancel GRN in SAP'})).toBeDisabled());
  });
  it('blocks missing original references before cancellation', async () => {
    show({...job, documents:[{material_doc:'5000001882',material_doc_year:'0'}]});
    await waitFor(() => expect(mocks.access).toHaveBeenCalled()); expect(screen.getByRole('button',{name:'Cancel GRN in SAP'})).toBeDisabled(); expect(mocks.cancel).not.toHaveBeenCalled();
  });
  it.each(['Prepared','Uncertain','Cancelled'])('does not dispatch a %s GRN', async state => { show({...job,state}); expect(screen.queryByRole('button',{name:'Cancel GRN in SAP'})).toBeNull(); expect(mocks.cancel).not.toHaveBeenCalled(); });
});
