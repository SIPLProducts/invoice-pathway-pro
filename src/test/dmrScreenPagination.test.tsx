import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import DMRUpdate from '@/pages/DMRUpdate';
import DMRDetail from '@/pages/DMRDetail';
import type { SapApi } from '@/lib/sapApisStore';
vi.mock('@/components/ReceiptTypeCorrection', () => ({ ReceiptTypeCorrection: () => null }));
vi.mock('@/integrations/supabase/client', () => {
  const chain: Record<string, unknown> = {};
  for (const method of ['select', 'order', 'eq', 'neq', 'upsert', 'delete', 'on', 'subscribe']) chain[method] = () => chain;
  chain.then = (resolve: (value: unknown) => unknown) => Promise.resolve({ data: [], error: null }).then(resolve);
  return { supabase: { from: () => chain, channel: () => chain, removeChannel: vi.fn() } };
});

const endpoint = '/sap/opu/odata4/sap/zsb_gate_entry_o4/srvd_a2x/sap/zsd_gate_entry/0001/GateHeader?$expand=_Item';
const api = { name: 'Get DMR List', endpoint, method: 'GET', status: 'Active', rowKey: 'GateId', childKey: '_Item', baseUrl: 'https://sap.example.test', responseHeaderFields: [{ key: 'GateId', label: 'Gate ID', type: 'string' }] } as SapApi;
vi.mock('@/hooks/useGateApis', () => ({ useGateApis: () => ({ apis: [api], selectedApi: api, updateApi: null, itemUpdateApi: null }) }));
vi.mock('@/lib/auth', () => ({ useAuth: () => ({ can: () => true }) }));
vi.mock('@/lib/sapConnection', () => ({ ensureSapConnectionLoaded: vi.fn(), getSapConnection: () => ({ middlewareUrl: 'http://localhost:8080' }), useSapConnection: () => ({ middlewareUrl: 'http://localhost:8080' }) }));
vi.mock('@/lib/userScope', () => ({ useUserScope: () => null, rowInScope: () => true, scopeKey: () => '', scopeRows: (rows: unknown[]) => rows }));
vi.mock('@/hooks/useSapPoLookup', () => ({ useSapPoLookup: () => ({ lines: [], loading: false, ready: false, error: null, notFound: false, reset: vi.fn(), lookup: vi.fn() }) }));
vi.mock('@/lib/sapSession', () => ({ useSapSession: () => null, getSapSessionHeaders: () => ({}), markSapSessionActive: vi.fn(), markSapSessionExpired: vi.fn() }));
vi.mock('@/lib/sapCallLog', () => ({ logTag: () => ({}) }));
vi.mock('@/lib/receiptUpdates', () => ({ useReceiptUpdates: vi.fn() }));
vi.mock('@/components/EditableItemsTable', () => ({ EditableItemsTable: ({ items }: { items: Record<string, unknown>[] }) => <div>{items.map((item, index) => <span key={index}>{String(item.Material)}</span>)}</div> }));
const fetchMock = vi.fn();
const response = (data: unknown, status = 200) => new Response(JSON.stringify(data), { status });
const target = { GateId: '2007260125', Plant: '2007', GateStatus: 'OPEN', InvoiceNo: 'PAGE-TWO-INVOICE', _Item: [{ Material: 'PAGE-TWO-MATERIAL' }] };
function pages() {
  fetchMock.mockResolvedValueOnce(response({ value: Array.from({ length: 100 }, (_, i) => ({ GateId: `200726${String(i).padStart(4, '0')}` })), '@odata.nextLink': 'GateHeader?$expand=_Item&$skiptoken=100' }))
    .mockResolvedValueOnce(response({ value: [target], '@odata.nextLink': 'GateHeader?$expand=_Item&$skiptoken=200' }))
    .mockResolvedValueOnce(response({ value: [{ GateId: '2007260200' }] }));
}
function mount(path: string) {
  render(<MemoryRouter initialEntries={[path]}><Routes><Route path='/dmr/update' element={<DMRUpdate />} /><Route path='/dmr/:id' element={<DMRDetail />} /></Routes></MemoryRouter>);
}
beforeEach(() => { fetchMock.mockReset(); vi.stubGlobal('fetch', fetchMock); });
afterEach(() => { cleanup(); vi.unstubAllGlobals(); });
describe('complete configured DMR screen reads', () => {
  it.each(['/dmr/update', '/dmr/2007260125'])('fetches Gate 2007260125 and its expanded items from later pages on %s without writes', async path => {
    pages(); mount(path);
    await waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(3));
    if (path === '/dmr/update') {
      await waitFor(() => expect(screen.getByRole('button', { name: 'Fetch' })).toBeDisabled());
      fireEvent.change(screen.getByLabelText('DR ID'), { target: { value: '2007260125' } });
      await waitFor(() => expect(screen.getByRole('button', { name: 'Fetch' })).toBeEnabled());
      pages(); fireEvent.click(screen.getByRole('button', { name: 'Fetch' }));
    }
    expect(await screen.findByText('PAGE-TWO-MATERIAL')).toBeInTheDocument();
    expect(screen.getByRole('textbox', { name: 'DC/Invoice Number' })).toHaveValue('PAGE-TWO-INVOICE');
    expect(fetchMock.mock.calls.map(call => call[1].headers['x-sap-path'])).toEqual(path === '/dmr/update' ? [endpoint, endpoint + '&$skiptoken=100', endpoint + '&$skiptoken=200', endpoint, endpoint + '&$skiptoken=100', endpoint + '&$skiptoken=200'] : [endpoint, endpoint + '&$skiptoken=100', endpoint + '&$skiptoken=200']);
    expect(fetchMock.mock.calls.every(call => call[0] === 'http://localhost:8080/api/odata' && call[1].credentials === 'omit' && !call[1].body)).toBe(true);
  });
  it('does not display a partial receipt when a later Display page fails, and Refresh recovers', async () => {
    fetchMock.mockResolvedValueOnce(response({ value: [target], '@odata.nextLink': 'GateHeader?$expand=_Item&$skiptoken=100' })).mockResolvedValueOnce(response({ error: { message: 'Later page unavailable' } }, 503));
    mount('/dmr/2007260125');
    expect(await screen.findByRole('alert')).toHaveTextContent('Later page unavailable');
    expect(screen.queryByText('PAGE-TWO-MATERIAL')).not.toBeInTheDocument();
    pages(); fireEvent.click(screen.getByRole('button', { name: 'Refresh' }));
    expect(await screen.findByText('PAGE-TWO-MATERIAL')).toBeInTheDocument();
    expect(fetchMock).toHaveBeenCalledTimes(5);
  });
});