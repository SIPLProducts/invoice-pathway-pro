import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ChangeDmrPoReceipt } from '@/components/ChangeDmrPoReceipt';
import type { SapApi, FieldDef } from '@/lib/sapApisStore';
import { setUserScope } from '@/lib/userScope';
const mocks = vi.hoisted(() => ({ headerSubmit: vi.fn(), itemSubmit: vi.fn(), refresh: vi.fn(), lookup: vi.fn(), pending: false,
  lines: [] as Record<string, unknown>[], fail: false }));
vi.mock('@/integrations/supabase/client', () => {
  const chain: Record<string, unknown> = {};
  for (const method of ['select', 'order', 'eq', 'neq', 'upsert', 'delete', 'on', 'subscribe']) chain[method] = () => chain;
  chain.then = (resolve: (value: unknown) => unknown) => Promise.resolve({ data: [], error: null }).then(resolve);
  return { supabase: { from: () => chain, channel: () => chain, removeChannel: vi.fn(), functions: { invoke: vi.fn().mockResolvedValue({ data: null, error: null }) } } };
});
vi.mock('@/components/ReceiptTypeCorrection', () => ({ ReceiptTypeCorrection: () => null }));
vi.mock('@/hooks/useSapPoLookup', async () => {
  const { useState, useCallback, useRef } = await import('react');
  return { useSapPoLookup: () => {
    const [lines, setLines] = useState<Record<string, unknown>[]>([]);
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const id = useRef(0);
    const reset = useCallback(() => { id.current++; setLines([]); setLoading(false); setError(null); }, []);
    return { lines, loading, error, notFound: false, ready: true, reset,
      lookup: async (po: string) => { mocks.lookup(po); const request = ++id.current; setLoading(true);
        await mocks.lookup.mock.results.at(-1)?.value;
        if (request !== id.current) return;
        setLoading(false); if (mocks.fail) setError('SAP read failed'); else setLines([...mocks.lines]);
      } };
  } };
});
vi.mock('@/hooks/useSapUpdate', async original => ({ ...await original<typeof import('@/hooks/useSapUpdate')>(), useSapUpdate: () => ({ submit: mocks.headerSubmit, loading: false, proxyConfigured: true, updateConfigured: true }) }));
vi.mock('@/hooks/useSapItemsBatch', () => ({ useSapItemsBatch: () => ({ submit: mocks.itemSubmit, loading: false, proxyConfigured: true }) }));
vi.mock('@/lib/alerts', () => ({ alertError: vi.fn(), alertSuccess: vi.fn(), confirmAction: vi.fn().mockResolvedValue(true) }));
vi.mock('@/lib/receiptHistory', () => ({ recordReceiptEvent: vi.fn().mockResolvedValue(true) }));
const f = (key: string, type: FieldDef['type'] = 'string'): FieldDef => ({ key, label: key, type });
const headerFields = ['gate_id', 'plant', 'vendor', 'vendor_name', 'gst', 'po_number', 'invoice_no'].map(key => f(key));
const itemFields = ['po_number', 'materials_code', 'materials_description', 'uom', 'po_quantity'].map(key => f(key));
const update = { requestHeaderFields: headerFields, keyField: 'gate_id', updateEndpoint: '/api/gate/headers/{gate_id}' } as SapApi;
const batch = { requestItemFields: itemFields, updateEndpoint: '/api/gate/batch' } as SapApi;
const row = { GateId: '20070001', Plant: '2007', GateStatus: 'OPEN', PoNumber: 'OLD', Vendor: 'OLD', VendorName: 'Old name', Gst: 'OLDGST', InvoiceNo: 'KEEP', _Item: [
  { GateId: '20070001', ItemNo: '010', PoItem: '10', PoNumber: 'OLD', Material: 'OLDMAT', MaterialDesc: 'Old desc', Unit: 'EA', PoQuantity: 1, Quantity: 4 },
] };
const schema = { id: 'dmr', label: 'DMR', rowsPath: 'value', rowKey: 'gate_id', proxyPath: '/api/gate/headers', childKey: '_Item', columns: [], childColumns: ['ItemNo', 'PoItem', 'PoNumber', 'Material', 'MaterialDesc', 'Unit', 'PoQuantity', 'Quantity'].map(path => ({ path, header: path })) };
function mount(overrides: Partial<Parameters<typeof ChangeDmrPoReceipt>[0]> = {}) {
  return render(<MemoryRouter><ChangeDmrPoReceipt row={row} schema={schema} headerFields={headerFields} keyPath="gate_id" editable updateApi={update} itemUpdateApi={batch} refresh={mocks.refresh} {...overrides} /></MemoryRouter>);
}
async function enter() { fireEvent.change(screen.getByRole('textbox', { name: 'PO Number' }), { target: { value: 'NEW' } }); fireEvent.click(screen.getByRole('button', { name: 'Enter' })); await screen.findByText(/PO values replaced/); }
beforeEach(() => {
  vi.clearAllMocks(); setUserScope(null); mocks.fail = false;
  mocks.lines = [{ PoNumber: 'NEW', PoItem: '10', Plant: '2007', Vendor: 'NEW', VendorName: 'New name', Gst: 'NEWGST', Material: 'NEWMAT', MaterialDesc: 'New desc', Unit: 'KG', PoQuantity: 30 }];
  mocks.lookup.mockResolvedValue(undefined); mocks.headerSubmit.mockResolvedValue({ ok: true }); mocks.itemSubmit.mockResolvedValue({ ok: true });
  Element.prototype.scrollIntoView = vi.fn();
});
afterEach(() => { cleanup(); setUserScope(null); });
describe('Change DMR adjacent Enter', () => {
  it('prefills PO, replaces header/items without writing and preserves invoice/receipt quantity', async () => {
    mount(); expect(screen.getByRole('textbox', { name: 'PO Number' })).toHaveValue('OLD'); await enter();
    expect(screen.getByRole('textbox', { name: 'Vendor Code' })).toHaveValue('NEW');
    expect(screen.getByRole('textbox', { name: 'DC/Invoice Number' })).toHaveValue('KEEP');
    expect(screen.getByRole('cell', { name: 'NEWMAT' })).toBeInTheDocument();
    expect(screen.getByRole('cell', { name: '4' })).toBeInTheDocument();
    expect(mocks.headerSubmit).not.toHaveBeenCalled(); expect(mocks.itemSubmit).not.toHaveBeenCalled();
  });
  it('carries replaced header values into Save against the original SAP row', async () => {
    mount(); await enter(); fireEvent.click(screen.getByRole('button', { name: 'Edit & Update in SAP' }));
    fireEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Save changes' }));
    await waitFor(() => expect(mocks.headerSubmit).toHaveBeenCalledTimes(1));
    expect(mocks.headerSubmit.mock.calls[0][0]).toBe(row);
    expect(mocks.headerSubmit.mock.calls[0][1]).toEqual({ Vendor: 'NEW', VendorName: 'New name', Gst: 'NEWGST', PoNumber: 'NEW' });
    expect(screen.getByRole('cell', { name: 'NEWMAT' })).toBeInTheDocument();
  });
  it('saves configured PO item references with original receipt item ID and new Unit', async () => {
    mount(); await enter(); fireEvent.click(screen.getByRole('button', { name: 'Edit Items' }));
    const quantity = screen.getByRole('textbox', { name: 'Quantity item 010' });
    fireEvent.change(quantity, { target: { value: '5' } });
    fireEvent.click(screen.getByRole('button', { name: 'Save All to SAP' }));
    await waitFor(() => expect(mocks.itemSubmit).toHaveBeenCalledTimes(1));
    expect(mocks.itemSubmit.mock.calls[0][0]).toEqual({ gateId: '20070001', items: [{ item_no: '010', PoNumber: 'NEW', Material: 'NEWMAT', MaterialDesc: 'New desc', Unit: 'KG', PoQuantity: 30, Quantity: 5 }] });
  });
  it('retains fetched changes after failed header and item saves', async () => {
    mocks.headerSubmit.mockResolvedValue({ ok: false, error: 'Header rejected' });
    mocks.itemSubmit.mockResolvedValue({ ok: false, error: 'Items rejected' });
    mount(); await enter(); fireEvent.click(screen.getByRole('button', { name: 'Edit & Update in SAP' }));
    fireEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Save changes' }));
    await waitFor(() => expect(mocks.headerSubmit).toHaveBeenCalledTimes(1));
    expect(within(screen.getByRole('dialog')).getByRole('textbox', { name: 'Vendor Code' })).toHaveValue('NEW');
    fireEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Cancel' }));
    fireEvent.click(screen.getByRole('button', { name: 'Edit Items' }));
    fireEvent.click(screen.getByRole('button', { name: 'Save All to SAP' }));
    await waitFor(() => expect(mocks.itemSubmit).toHaveBeenCalledTimes(1));
    expect(screen.getByRole('button', { name: 'Save All to SAP' })).toBeEnabled();
    expect(screen.getByText(/PO values replaced/)).toBeInTheDocument();
    expect(mocks.refresh).not.toHaveBeenCalled();
  });
  it('supports keyboard Enter and discard without writing', async () => {
    mount(); const input = screen.getByRole('textbox', { name: 'PO Number' });
    fireEvent.change(input, { target: { value: 'NEW' } }); fireEvent.keyDown(input, { key: 'Enter' }); await screen.findByText(/PO values replaced/);
    fireEvent.click(screen.getByRole('button', { name: 'Discard PO changes' }));
    expect(input).toHaveValue('OLD'); expect(screen.getByRole('textbox', { name: 'Vendor Code' })).toHaveValue('OLD');
    expect(mocks.itemSubmit).not.toHaveBeenCalled();
  });
  it('blocks unsupported reference saves rather than silently omitting changes', async () => {
    mount({ itemUpdateApi: { ...batch, requestItemFields: [] } }); await enter();
    expect(screen.getByText('PO changes cannot be saved with the current SAP settings.')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Edit Items' })); expect(screen.getByRole('button', { name: 'Save All to SAP' })).toBeDisabled();
    expect(mocks.itemSubmit).not.toHaveBeenCalled();
  });
  it.each([{ editable: false }, { row: { ...row, GateStatus: 'GR POSTED' } }])('protects read-only or posted receipts', overrides => {
    mount(overrides); expect(screen.getByRole('button', { name: 'Enter' })).toBeDisabled();
    expect(screen.getByRole('textbox', { name: 'PO Number' })).toHaveAttribute('readonly');
  });
  it('rejects a PO outside the selected Plant without replacing data', async () => {
    setUserScope({ userId: 'u', plant: { id: 'p', code: '2007', name: 'Plant' }, role: { id: 'r', name: 'Role', is_master: false }, ready: true });
    mocks.lines = [{ ...mocks.lines[0], Plant: 'OTHER' }]; mount();
    fireEvent.change(screen.getByRole('textbox', { name: 'PO Number' }), { target: { value: 'NEW' } }); fireEvent.click(screen.getByRole('button', { name: 'Enter' }));
    await screen.findByText('The PO does not belong to the selected plant.'); expect(screen.getByRole('textbox', { name: 'Vendor Code' })).toHaveValue('OLD');
  });
  it('discards stale reads when PO input changes and shows failures without erasing receipt', async () => {
    let finish!: () => void; mocks.lookup.mockImplementation(() => new Promise<void>(resolve => { finish = resolve; })); mount();
    const input = screen.getByRole('textbox', { name: 'PO Number' }); fireEvent.click(screen.getByRole('button', { name: 'Enter' }));
    expect(screen.getByText('Fetching PO details…')).toBeInTheDocument(); fireEvent.change(input, { target: { value: 'OTHER' } }); finish();
    await waitFor(() => expect(screen.queryByText('Fetching PO details…')).not.toBeInTheDocument()); expect(screen.queryByText(/PO values replaced/)).not.toBeInTheDocument();
    mocks.lookup.mockResolvedValue(undefined); mocks.fail = true; fireEvent.click(screen.getByRole('button', { name: 'Enter' })); await screen.findByText('SAP read failed');
    expect(screen.getByRole('textbox', { name: 'Vendor Code' })).toHaveValue('OLD');
  });
});
