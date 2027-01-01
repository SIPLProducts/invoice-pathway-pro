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
const update = { endpoint: "/sap/test/0001/Receipts(ReceiptId='{gate_id}')", method: 'PATCH', requestHeaderFields: headerFields, keyField: 'gate_id', updateEndpoint: '/api/gate/headers/{gate_id}' } as SapApi;
const batch = { endpoint: '/sap/test/0001/$batch', method: 'POST', batchItemEndpoint: "ReceiptLines(ReceiptId='{gate_id}',LineId='{item_no}')", requestItemFields: [...itemFields, f('quantity', 'number')], updateEndpoint: '/api/gate/batch' } as SapApi;
const row = { GateId: '20070001', Plant: '2007', GateStatus: 'OPEN', PoNumber: 'OLD', Vendor: 'OLD', VendorName: 'Old name', Gst: 'OLDGST', InvoiceNo: 'KEEP', _Item: [
  { GateId: '20070001', ItemNo: '010', PoItem: '10', PoNumber: 'OLD', Material: 'OLDMAT', MaterialDesc: 'Old desc', Unit: 'EA', PoQuantity: 1, Quantity: 4 },
] };
const schema = { id: 'dmr', label: 'DMR', rowsPath: 'value', rowKey: 'gate_id', proxyPath: '/api/gate/headers', childKey: '_Item', columns: [], childColumns: ['ItemNo', 'PoItem', 'PoNumber', 'Material', 'MaterialDesc', 'Unit', 'PoQuantity', 'Quantity'].map(path => ({ path, header: path })) };
function mount(overrides: Partial<Parameters<typeof ChangeDmrPoReceipt>[0]> = {}) {
  return render(<MemoryRouter><ChangeDmrPoReceipt row={row} schema={schema} headerFields={headerFields} keyPath="gate_id" editable updateApi={update} itemUpdateApi={batch} refresh={mocks.refresh} {...overrides} /></MemoryRouter>);
}
function edit() { fireEvent.click(screen.getByRole('button', { name: 'Edit & Update in SAP' })); }
async function enter() { fireEvent.change(screen.getByRole('textbox', { name: 'PO Number' }), { target: { value: 'NEW' } }); fireEvent.click(screen.getByRole('button', { name: 'Enter' })); await screen.findByText(/1 items changed/); }
beforeEach(() => {
  vi.clearAllMocks(); setUserScope(null); mocks.fail = false;
  mocks.lines = [{ PoNumber: 'NEW', PoItem: '10', Plant: '2007', Vendor: 'NEW', VendorName: 'New name', Gst: 'NEWGST', Material: 'NEWMAT', MaterialDesc: 'New desc', Unit: 'KG', PoQuantity: 30 }];
  mocks.lookup.mockResolvedValue(undefined); mocks.headerSubmit.mockResolvedValue({ ok: true }); mocks.itemSubmit.mockResolvedValue({ ok: true });
  Element.prototype.scrollIntoView = vi.fn();
});
afterEach(() => { cleanup(); setUserScope(null); });
describe('Change DMR inline header and combined save', () => {
  it('keeps fetched data read-only until header Edit, without opening a popup', () => {
    mount(); expect(screen.queryByRole('button', { name: 'Enter' })).not.toBeInTheDocument();
    expect(screen.getByRole('textbox', { name: 'PO / OBD Number' })).toHaveAttribute('readonly');
    edit(); expect(screen.getByRole('textbox', { name: 'PO Number' })).toHaveValue('OLD');
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });
  it('replaces header/items without writing and preserves unrelated inline edits and receipt quantity', async () => {
    mount(); edit(); fireEvent.change(screen.getByRole('textbox', { name: 'DC/Invoice Number' }), { target: { value: 'TYPED' } }); await enter();
    expect(screen.getByRole('textbox', { name: 'Vendor Code' })).toHaveValue('NEW');
    expect(screen.getByRole('textbox', { name: 'DC/Invoice Number' })).toHaveValue('TYPED');
    expect(screen.getByRole('cell', { name: 'NEWMAT' })).toBeInTheDocument();
    expect(screen.getByRole('row', { name: 'Item 010 — unsaved changes' })).toBeInTheDocument();
    expect(screen.getByRole('cell', { name: '4' })).toBeInTheDocument();
    expect(mocks.itemSubmit).not.toHaveBeenCalled();
  });
  it('saves both sections in exactly one batch and uses original item IDs with final unit', async () => {
    mount(); edit(); await enter(); fireEvent.click(screen.getByRole('button', { name: 'Edit Items' }));
    fireEvent.change(screen.getByRole('textbox', { name: 'Quantity item 010' }), { target: { value: '5' } });
    expect(screen.queryByRole('button', { name: 'Save All to SAP' })).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Save to SAP' }));
    await waitFor(() => expect(mocks.itemSubmit).toHaveBeenCalledTimes(1));
    expect(mocks.itemSubmit.mock.calls[0][0]).toEqual({ gateId: '20070001', header: { Vendor: 'NEW', VendorName: 'New name', Gst: 'NEWGST', PoNumber: 'NEW' }, items: [{ item_no: '010', PoNumber: 'NEW', Material: 'NEWMAT', MaterialDesc: 'New desc', Unit: 'KG', PoQuantity: 30, Quantity: 5 }] });
    expect(mocks.headerSubmit).not.toHaveBeenCalled(); await waitFor(() => expect(mocks.refresh).toHaveBeenCalledTimes(1));
    expect(screen.queryByRole('button', { name: 'Enter' })).not.toBeInTheDocument();
  });
  it('retains both drafts after combined save failure', async () => {
    mocks.itemSubmit.mockResolvedValue({ ok: false, error: 'Rejected' }); mount(); edit(); await enter();
    fireEvent.click(screen.getByRole('button', { name: 'Save to SAP' })); await waitFor(() => expect(mocks.itemSubmit).toHaveBeenCalledTimes(1));
    expect(screen.getByRole('textbox', { name: 'Vendor Code' })).toHaveValue('NEW');
    expect(screen.getByRole('cell', { name: 'NEWMAT' })).toBeInTheDocument(); expect(mocks.refresh).not.toHaveBeenCalled();
  });
  it('supports keyboard Enter and Cancel restores both sections without writing', async () => {
    mount(); edit(); const input = screen.getByRole('textbox', { name: 'PO Number' });
    fireEvent.change(input, { target: { value: 'NEW' } }); fireEvent.keyDown(input, { key: 'Enter' }); await screen.findByText(/1 items changed/);
    fireEvent.click(screen.getByRole('button', { name: 'Cancel header edit' }));
    expect(screen.getByRole('textbox', { name: 'PO / OBD Number' })).toHaveValue('OLD'); expect(screen.getByRole('cell', { name: 'OLDMAT' })).toBeInTheDocument();
    expect(screen.queryByRole('row', { name: /unsaved changes/ })).not.toBeInTheDocument(); expect(mocks.itemSubmit).not.toHaveBeenCalled();
  });
  it('saves header-only inline changes without an item batch API', async () => {
    mount({itemUpdateApi: null}); edit(); fireEvent.change(screen.getByRole('textbox', { name: 'DC/Invoice Number' }), { target: { value: 'EDIT' } });
    fireEvent.click(screen.getByRole('button', { name: 'Save to SAP' })); await waitFor(() => expect(mocks.headerSubmit).toHaveBeenCalledTimes(1));
    expect(mocks.headerSubmit.mock.calls[0][1]).toEqual({ InvoiceNo: 'EDIT' }); expect(mocks.itemSubmit).not.toHaveBeenCalled();
  });
  it('retains independent item-only edit and save', async () => {
    mount(); fireEvent.click(screen.getByRole('button', { name: 'Edit Items' }));
    fireEvent.change(screen.getByRole('textbox', { name: 'Quantity item 010' }), { target: { value: '5' } });
    fireEvent.click(screen.getByRole('button', { name: 'Save All to SAP' })); await waitFor(() => expect(mocks.itemSubmit).toHaveBeenCalledTimes(1));
    expect(mocks.itemSubmit.mock.calls[0][0]).toEqual({ gateId: '20070001', items: [{ item_no: '010', Quantity: 5, Unit: 'EA' }] });
  });
  it('previews unconfigured OpenQty without blocking supported changes or writing it', async () => {
    mocks.lines[0].OpenQty = 10;
    mount({ row: { ...row, _Item: [{ ...row._Item[0], OpenQty: 2 }] } }); edit(); await enter();
    expect(screen.getByText(/Open Qty refreshed for preview only/)).toBeInTheDocument();
    expect(screen.getByRole('cell', { name: '10 (preview only)' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Save to SAP' })).toBeEnabled();
    fireEvent.click(screen.getByRole('button', { name: 'Save to SAP' })); await waitFor(() => expect(mocks.itemSubmit).toHaveBeenCalledTimes(1));
    expect(mocks.itemSubmit.mock.calls[0][0].items[0]).not.toHaveProperty('OpenQty');
    expect(screen.queryByText(/Open Qty refreshed for preview only/)).not.toBeInTheDocument();
  });
  it('sends explicitly configured OpenQty under the actual SAP key', async () => {
    mocks.lines[0].OpenQty = 10;
    mount({ row: { ...row, _Item: [{ ...row._Item[0], OpenQty: 2 }] }, itemUpdateApi: { ...batch, requestItemFields: [...batch.requestItemFields!, f('open_quantity','number')] } }); edit(); await enter();
    expect(screen.queryByText(/Open Qty refreshed for preview only/)).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Save to SAP' })); await waitFor(() => expect(mocks.itemSubmit).toHaveBeenCalledTimes(1));
    expect(mocks.itemSubmit.mock.calls[0][0].items[0].OpenQty).toBe(10);
  });
  it('Cancel discards reference previews and writable drafts together', async () => {
    mocks.lines[0].OpenQty = 10; mount({ row: { ...row, _Item: [{ ...row._Item[0], OpenQty: 2 }] } }); edit(); await enter();
    fireEvent.click(screen.getByRole('button', { name: 'Cancel header edit' }));
    expect(screen.queryByText(/preview only/)).not.toBeInTheDocument(); expect(screen.getByRole('cell', { name: '2' })).toBeInTheDocument(); expect(mocks.itemSubmit).not.toHaveBeenCalled();
  });
  it('blocks unsupported reference changes and incompatible target services', async () => {
    mount({ itemUpdateApi: { ...batch, requestItemFields: [] } }); edit(); await enter();
    expect(screen.getByRole('button', { name: 'Save to SAP' })).toBeDisabled(); expect(mocks.itemSubmit).not.toHaveBeenCalled();
  });
  it('blocks cross-service save without splitting header and items', async () => {
    mount({ itemUpdateApi: { ...batch, endpoint: '/sap/other/0001/$batch' } }); edit(); await enter();
    fireEvent.change(screen.getByRole('textbox', { name: 'DC/Invoice Number' }), { target: { value: 'EDIT' } });
    expect(screen.getByRole('button', { name: 'Save to SAP' })).toBeDisabled();
  });
  it.each([{ editable: false }, { row: { ...row, GateStatus: 'GR POSTED' } }])('protects read-only or posted receipts', overrides => {
    mount(overrides); expect(screen.queryByRole('button', { name: 'Enter' })).not.toBeInTheDocument();
    expect(screen.getByRole('textbox', { name: 'PO / OBD Number' })).toHaveAttribute('readonly');
  });
  it('rejects wrong-plant PO without changing header or items', async () => {
    setUserScope({ userId: 'u', plant: { id: 'p', code: '2007', name: 'Plant' }, role: { id: 'r', name: 'Role', is_master: false }, ready: true });
    mocks.lines = [{ ...mocks.lines[0], Plant: 'OTHER' }]; mount(); edit();
    fireEvent.change(screen.getByRole('textbox', { name: 'PO Number' }), { target: { value: 'NEW' } }); fireEvent.click(screen.getByRole('button', { name: 'Enter' }));
    await screen.findByText('The PO does not belong to the selected plant.'); expect(screen.getByRole('textbox', { name: 'Vendor Code' })).toHaveValue('OLD');
  });
  it('blocks a changed PO until Enter verifies it', async () => {
    mount(); edit(); fireEvent.change(screen.getByRole('textbox', { name: 'PO Number' }), { target: { value: 'NEW' } });
    fireEvent.click(screen.getByRole('button', { name: 'Save to SAP' }));
    expect(mocks.itemSubmit).not.toHaveBeenCalled();
  });
  it('rejects a partially matched PO without changing header or items', async () => {
    mocks.lines = [{ ...mocks.lines[0], PoItem: '99' }]; mount(); edit();
    fireEvent.change(screen.getByRole('textbox', { name: 'PO Number' }), { target: { value: 'NEW' } }); fireEvent.click(screen.getByRole('button', { name: 'Enter' }));
    await screen.findByText('Receipt item 1 has no unique matching PO item.');
    expect(screen.getByRole('textbox', { name: 'Vendor Code' })).toHaveValue('OLD'); expect(screen.getByRole('cell', { name: 'OLDMAT' })).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Save to SAP' })); expect(mocks.itemSubmit).not.toHaveBeenCalled();
  });
  it('blocks saving changed item quantities that are invalid', async () => {
    mount(); edit(); await enter(); fireEvent.click(screen.getByRole('button', { name: 'Edit Items' }));
    fireEvent.change(screen.getByRole('textbox', { name: 'Quantity item 010' }), { target: { value: '' } });
    fireEvent.click(screen.getByRole('button', { name: 'Save to SAP' })); expect(mocks.itemSubmit).not.toHaveBeenCalled();
  });
  it('cancels manual item correction back to the staged PO result', async () => {
    mount(); edit(); await enter(); fireEvent.click(screen.getByRole('button', { name: 'Edit Items' }));
    fireEvent.change(screen.getByRole('textbox', { name: 'Quantity item 010' }), { target: { value: '5' } });
    fireEvent.click(screen.getByRole('button', { name: /^Cancel$/ }));
    expect(screen.getByRole('cell', { name: '4' })).toBeInTheDocument(); expect(screen.getByRole('cell', { name: 'NEWMAT' })).toBeInTheDocument();
  });
  it('aborts pending PO reads when inline editing is cancelled', async () => {
    let finish!: () => void; mocks.lookup.mockImplementation(() => new Promise<void>(resolve => { finish = resolve; })); mount(); edit();
    fireEvent.click(screen.getByRole('button', { name: 'Enter' })); expect(screen.getByText('Fetching PO details…')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Cancel header edit' })); finish();
    await waitFor(() => expect(screen.getByRole('textbox', { name: 'Vendor Code' })).toHaveValue('OLD'));
    expect(mocks.itemSubmit).not.toHaveBeenCalled();
  });
});


it.each(['DMR', 'DSR', 'DER'])('replaces repeated unique PO references across all %s receipt lines in one save', async receiptType => {
  const receipt = { ...row, EntryType: receiptType, _Item: [1, 2, 3].map(n => ({ ...row._Item[0], ItemNo: String(n), Quantity: n })) };
  mount({ row: receipt }); edit();
  fireEvent.change(screen.getByRole('textbox', { name: 'PO Number' }), { target: { value: 'NEW' } });
  fireEvent.click(screen.getByRole('button', { name: 'Enter' }));
  await screen.findByText(/3 items changed/);
  expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  expect(mocks.itemSubmit).not.toHaveBeenCalled();
  fireEvent.click(screen.getByRole('button', { name: 'Save to SAP' }));
  await waitFor(() => expect(mocks.itemSubmit).toHaveBeenCalledTimes(1));
  expect(mocks.itemSubmit.mock.calls[0][0].items.map((i: {item_no: string}) => i.item_no)).toEqual(['1', '2', '3']);
  expect(mocks.itemSubmit.mock.calls[0][0].header.PoNumber).toBe('NEW');
});
it('requires explicit new PO mapping, saves configured reference changes and replaces a prior mapping cleanly', async () => {
  mocks.lines = [{ ...mocks.lines[0], PoItem: '99' }, { ...mocks.lines[0], PoItem: '88', Material: 'OLDMAT', MaterialDesc: 'Old desc', Unit: 'EA', PoQuantity: 1 }];
  mount({ itemUpdateApi: { ...batch, requestItemFields: [...batch.requestItemFields!, f('po_item')] } }); edit();
  fireEvent.change(screen.getByRole('textbox', { name: 'PO Number' }), { target: { value: 'NEW' } });
  fireEvent.click(screen.getByRole('button', { name: 'Enter' }));
  await screen.findByText('Receipt item 1 has no unique matching PO item.');
  expect(screen.getByRole('button', { name: 'Save to SAP' })).toBeDisabled();
  fireEvent.click(screen.getByRole('combobox', { name: 'Replacement PO line for item 010' }));
  fireEvent.click(screen.getByRole('option', { name: /PO line 1/ }));
  fireEvent.click(screen.getByRole('button', { name: 'Apply PO replacement' }));
  expect(screen.getByRole('textbox', { name: 'Vendor Code' })).toHaveValue('NEW');
  expect(screen.getByRole('cell', { name: 'NEWMAT' })).toBeInTheDocument();
  fireEvent.click(screen.getByRole('combobox', { name: 'Replacement PO line for item 010' }));
  fireEvent.click(screen.getByRole('option', { name: /PO line 2/ }));
  expect(screen.getByRole('button', { name: 'Save to SAP' })).toBeDisabled();
  fireEvent.click(screen.getByRole('button', { name: 'Apply PO replacement' }));
  expect(screen.getByRole('cell', { name: 'OLDMAT' })).toBeInTheDocument();
  expect(screen.queryByRole('cell', { name: 'NEWMAT' })).not.toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: 'Save to SAP' }));
  await waitFor(() => expect(mocks.itemSubmit).toHaveBeenCalledTimes(1));
  expect(mocks.itemSubmit.mock.calls[0][0].items).toEqual([{item_no:'010', PoItem:'88', PoNumber:'NEW'}]);
});


describe('missing saved invoice total recovery', () => {
  const totalsApi = { ...update, requestHeaderFields: [...headerFields, f('TotalInvoiceValue', 'number'), f('TotalAmount', 'number')] };
  const old = { ...row, TotalInvoiceValue: 0, IgstAmount: 29192.95, OtherCharges: 0.04, TotalAmount: 29192.99 };
  it('offers edit-icon entry only inside authorized header Edit and saves both totals once', async () => {
    mount({ row: old, updateApi: totalsApi });
    expect(screen.queryByRole('button', { name: 'Add Total Invoice Value manually' })).not.toBeInTheDocument();
    edit();
    expect(screen.queryByLabelText('Enter Total Invoice Value')).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Add Total Invoice Value manually' }));
    fireEvent.change(screen.getByLabelText('Enter Total Invoice Value'), { target: { value: '162183.01' } });
    fireEvent.click(screen.getByRole('button', { name: 'Confirm invoice value' }));
    expect(screen.getByRole('textbox', { name: 'Total Amount' })).toHaveValue('191376');
    fireEvent.click(screen.getByRole('button', { name: 'Save to SAP' }));
    await waitFor(() => expect(mocks.headerSubmit).toHaveBeenCalledTimes(1));
    expect(mocks.headerSubmit.mock.calls[0][1]).toEqual({ TotalInvoiceValue: 162183.01, TotalAmount: 191376 });
    expect(mocks.itemSubmit).not.toHaveBeenCalled();
  });
  it('does not expose recovery for posted or read-only receipts', () => {
    mount({ row: { ...old, GateStatus: 'GR POSTED' }, updateApi: totalsApi });
    expect(screen.queryByRole('button', { name: 'Add Total Invoice Value manually' })).not.toBeInTheDocument();
    cleanup(); mount({ row: old, editable: false, updateApi: totalsApi });
    expect(screen.getByRole('button', { name: 'Edit & Update in SAP' })).toBeDisabled();
  });
  it('corrects an already saved invoice total again and saves both totals once', async () => {
    mount({ row: { ...old, TotalInvoiceValue: 162183.01, TotalAmount: 191376 }, updateApi: totalsApi });
    expect(screen.queryByRole('button', { name: 'Add Total Invoice Value manually' })).not.toBeInTheDocument();
    edit();
    expect(screen.getByRole('textbox', { name: 'Total Invoice Value' })).toHaveValue('₹1,62,183.01');
    fireEvent.click(screen.getByRole('button', { name: 'Add Total Invoice Value manually' }));
    fireEvent.change(screen.getByLabelText('Enter Total Invoice Value'), { target: { value: '200000' } });
    fireEvent.click(screen.getByRole('button', { name: 'Confirm invoice value' }));
    expect(screen.getByRole('textbox', { name: 'Total Amount' })).toHaveValue('229192.99');
    fireEvent.click(screen.getByRole('button', { name: 'Save to SAP' }));
    await waitFor(() => expect(mocks.headerSubmit).toHaveBeenCalledTimes(1));
    expect(mocks.headerSubmit.mock.calls[0][1]).toEqual({ TotalInvoiceValue: 200000, TotalAmount: 229192.99 });
    expect(mocks.itemSubmit).not.toHaveBeenCalled();
  });
  it('does not invent missing configured total write fields', () => {
    mount({ row: old }); edit();
    expect(screen.queryByRole('button', { name: 'Add Total Invoice Value manually' })).not.toBeInTheDocument();
    expect(screen.getByText('Manual invoice total entry requires SAP settings.')).toBeInTheDocument();
    expect(screen.queryByRole('textbox', { name: 'Total Invoice Value' })).not.toBeInTheDocument();
    expect(screen.getByText(/No invoice base amount is saved/)).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Information: Manual invoice total entry requires SAP settings.' }));
    expect(screen.getByText(/configure writable Total Invoice Value and Total Amount fields/)).toBeInTheDocument();
  });
  it.each([{ items: [] }, { items: [{ ...row._Item[0], InvoiceValue: 162183.01 }] }])('recovers a taxes-only header regardless of item amounts or absence', async ({ items }) => {
    mount({ row: { ...old, _Item: items }, updateApi: totalsApi }); edit();
    fireEvent.click(screen.getByRole('button', { name: 'Add Total Invoice Value manually' }));
    fireEvent.change(screen.getByLabelText('Enter Total Invoice Value'), { target: { value: '162183.01' } });
    fireEvent.click(screen.getByRole('button', { name: 'Confirm invoice value' }));
    fireEvent.click(screen.getByRole('button', { name: 'Save to SAP' }));
    await waitFor(() => expect(mocks.headerSubmit).toHaveBeenCalledTimes(1));
    expect(mocks.headerSubmit.mock.calls[0][1]).toEqual({ TotalInvoiceValue: 162183.01, TotalAmount: 191376 });
    expect(mocks.itemSubmit).not.toHaveBeenCalled();
  });
  it('cancels a confirmed total without changing SAP', () => {
    mount({ row: old, updateApi: totalsApi }); edit();
    fireEvent.click(screen.getByRole('button', { name: 'Add Total Invoice Value manually' }));
    fireEvent.change(screen.getByLabelText('Enter Total Invoice Value'), { target: { value: '500' } });
    fireEvent.click(screen.getByRole('button', { name: 'Confirm invoice value' }));
    fireEvent.click(screen.getByRole('button', { name: 'Cancel header edit' }));
    expect(screen.getByRole('textbox', { name: 'Total Invoice Value' })).toHaveValue('0');
    expect(mocks.headerSubmit).not.toHaveBeenCalled();
  });
});


it('editing an unrelated header must not recalculate saved totals', async () => {
  mount({ row: { ...row, TotalInvoiceValue: 100, TotalAmount: 120 }, updateApi: { ...update, requestHeaderFields: [...headerFields, f('TotalInvoiceValue', 'number'), f('TotalAmount', 'number')] } }); edit();
  fireEvent.change(screen.getByRole('textbox', { name: 'DC/Invoice Number' }), { target: { value: 'EDIT' } });
  fireEvent.click(screen.getByRole('button', { name: 'Save to SAP' }));
  await waitFor(() => expect(mocks.headerSubmit).toHaveBeenCalledTimes(1));
  expect(mocks.headerSubmit.mock.calls[0][1]).toEqual({ InvoiceNo: 'EDIT' });
});
