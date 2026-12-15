import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import DMRNew from '@/pages/DMRNew';
import { transferInvoice } from '@/lib/dmrAttachments';
const mocks = vi.hoisted(() => ({ stage: vi.fn(), finish: vi.fn(), submit: vi.fn(), history: vi.fn(), success: vi.fn(), confirm: vi.fn() }));
vi.mock('@/lib/auth', () => ({ useAuth: () => ({ can: () => true, user: { id: 'attachment-user' } }) }));
vi.mock('@/lib/dmrAttachments', async original => ({ ...await original<typeof import('@/lib/dmrAttachments')>(), stageInvoice: mocks.stage, finalizeInvoice: mocks.finish }));
vi.mock('@/hooks/useDmrDraft', () => ({ useDmrDraft: () => ({ available: false, draft: null, error: '' }) }));
vi.mock('@/hooks/useDmrInvoiceCheck', () => ({ useDmrInvoiceCheck: () => ({ blocked: false, needsVerification: false }) }));
vi.mock('@/lib/sapConnection', () => ({ useSapConnection: () => ({}) }));
vi.mock('@/lib/sapApisStore', () => ({ GATE_AMOUNT_KEYS: [], useSapApis: () => [{ name: 'Create DMR', method: "POST", status: "Active", endpoint: '/configured/create', rowKey: 'GateId', requestHeaderFields: [{ key: 'Plant', label: 'Plant', type: 'string', defaultValue: '0056' }], requestItemFields: [] }] }));
vi.mock('@/hooks/useSapCreate', () => ({ useSapCreate: () => ({ submit: mocks.submit, loading: false, proxyConfigured: true }) }));
vi.mock('@/hooks/useSapPoLookup', () => ({ useSapPoLookup: () => ({ reset: vi.fn(), lookup: vi.fn(), lines: [], loading: false }) }));
vi.mock('@/lib/receiptHistory', () => ({ recordReceiptEvent: mocks.history }));
vi.mock('@/lib/alerts', () => ({ alertSuccess: mocks.success, alertError: vi.fn(), confirmAction: mocks.confirm }));
function mount(files = [new File(['invoice original'], 'invoice.pdf', { type: 'application/pdf' })]) {
  const invoiceToken = transferInvoice('attachment-user', files);
  render(<MemoryRouter initialEntries={[{ pathname: '/dmr/new', state: { invoiceToken, ocr: { header: { Plant: '0056' }, items: [] } } }]}><Routes><Route path='/dmr/new' element={<DMRNew />} /><Route path='/dmr/sap-gate-entries' element={<p>Saved DMR list</p>} /></Routes></MemoryRouter>);
}
beforeEach(() => {
  vi.stubGlobal('URL', Object.assign(URL, { createObjectURL: vi.fn(() => 'blob:ocr-original'), revokeObjectURL: vi.fn() }));
  localStorage.clear();
  mocks.stage.mockResolvedValue({ id: 'invoice-1', file_name: 'invoice.pdf', object_path: 'attachment-user/invoice-1/invoice' });
  mocks.finish.mockResolvedValue({ id: 'invoice-1', gate_id: '0056001' });
  mocks.submit.mockResolvedValue({ ok: true, data: { GateId: '0056001' } });
  mocks.history.mockResolvedValue(true);
  mocks.confirm.mockResolvedValue(true);
});
afterEach(() => { cleanup(); vi.clearAllMocks(); });
describe('DMR submit with optional invoice', () => {
  it('saves every OCR original against one returned DMR with edited screen values', async () => {
    const files = [new File(['pdf bytes'], 'invoice.pdf', { type: 'application/pdf' }), new File(['photo bytes'], 'page2.png', { type: 'image/png' })];
    mocks.stage.mockResolvedValueOnce({ id: 'invoice-1' }).mockResolvedValueOnce({ id: 'invoice-2' });
    mount(files);
    await waitFor(() => expect(screen.getByLabelText('Plant')).toHaveValue('0056'));
    fireEvent.change(screen.getByLabelText('Plant'), { target: { value: '2007' } });
    fireEvent.click(screen.getByRole('button', { name: 'Save DMR' }));
    await screen.findByText('Saved DMR list');
    expect(mocks.submit).toHaveBeenCalledTimes(1);
    expect(mocks.submit.mock.calls[0][0]).toEqual({ Plant: '2007' });
    expect(mocks.stage.mock.calls.map(call => call[0])).toEqual(files);
    expect(mocks.finish.mock.calls).toEqual([['invoice-1', '0056001', 'DMR'], ['invoice-2', '0056001', 'DMR']]);
  });
  it.each(['DSR', 'DER'] as const)('%s retains OCR originals after switching and links the same returned receipt type', async (type) => {
    mount();
    fireEvent.click(screen.getByRole('radio', { name: new RegExp(`^${type} `) }));
    await waitFor(() => expect(screen.getByRole('radio', { name: new RegExp(`^${type} `) })).toHaveAttribute('aria-checked', 'true'));
    expect(screen.getByText('invoice.pdf')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: `Save ${type}` }));
    await screen.findByText('Saved DMR list');
    expect(mocks.submit).toHaveBeenCalledTimes(1);
    expect(mocks.stage).toHaveBeenCalledWith(expect.any(File), 'attachment-user', type);
    expect(mocks.finish).toHaveBeenCalledWith('invoice-1', '0056001', type);
    expect(mocks.history).toHaveBeenCalledWith('0056001', 'created', { type }, type, expect.any(Function));
  });
  it('does not send anything to SAP when invoice upload fails', async () => {
    mocks.stage.mockRejectedValueOnce(new Error('Upload unavailable'));
    mount(); fireEvent.click(screen.getByRole('button', { name: 'Save DMR' }));
    await screen.findByText('Invoice upload failed. Retry Save DMR; nothing was sent to SAP.');
    expect(mocks.submit).not.toHaveBeenCalled();
    expect(mocks.history).not.toHaveBeenCalled();
  });
  it('links the exact returned ID and preserves the SAP request without file metadata', async () => {
    mount(); fireEvent.click(screen.getByRole('button', { name: 'Save DMR' }));
    await screen.findByText('Saved DMR list');
    expect(mocks.submit).toHaveBeenCalledTimes(1);
    expect(mocks.submit.mock.calls[0][0]).toEqual({ Plant: '0056' });
    expect(mocks.finish).toHaveBeenCalledWith('invoice-1', '0056001', 'DMR');
  });
  it('blocks another SAP save and retries only attachment linking after SAP success', async () => {
    mocks.finish.mockRejectedValueOnce(new Error('Link unavailable'));
    mount(); fireEvent.click(screen.getByRole('button', { name: 'Save DMR' }));
    await screen.findByRole('button', { name: 'Retry attachment' });
    expect(screen.getByRole('button', { name: 'Save DMR' })).toBeDisabled();
    fireEvent.click(screen.getByRole('button', { name: 'Retry attachment' }));
    await screen.findByText('Saved DMR list');
    expect(mocks.submit).toHaveBeenCalledTimes(1);
    expect(mocks.stage).toHaveBeenCalledTimes(1);
    expect(mocks.finish.mock.calls).toEqual([['invoice-1', '0056001', 'DMR'], ['invoice-1', '0056001', 'DMR']]);
  });
  it('does not invent an ID or offer another SAP save when SAP omits it', async () => {
    mocks.submit.mockResolvedValueOnce({ ok: true, data: {} });
    mocks.finish.mockRejectedValueOnce(new Error('SAP did not return the DMR ID.'));
    mount(); fireEvent.click(screen.getByRole('button', { name: 'Save DMR' }));
    await waitFor(() => expect(screen.getByRole('button', { name: 'Retry attachment' })).toBeDisabled());
    expect(screen.getByRole('button', { name: 'Save DMR' })).toBeDisabled();
    expect(mocks.finish).toHaveBeenCalledWith('invoice-1', '', 'DMR');
    expect(mocks.submit).toHaveBeenCalledTimes(1);
  });
});
