import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { ApprovalReceiptViewDialog } from '@/components/ApprovalReceiptViewDialog';
import { setUserScope } from '@/lib/userScope';
import type { SapApi } from '@/lib/sapApisStore';

const { config } = vi.hoisted(() => ({ config: { api: null as SapApi | null } }));
const endpoint = '/sap/opu/odata4/example/0001/Headers?$expand=Lines';
const api = { name: 'Get DMR List', endpoint, method: 'GET', status: 'Active', rowKey: 'GateId', childKey: 'Lines', baseUrl: 'https://sap.example.test', responseHeaderFields: [{ key: 'GateId', label: 'Gate ID', type: 'string' }], responseItemFields: [{ key: 'Material', label: 'Material', type: 'string' }, { key: 'Quantity', label: 'Quantity', type: 'number' }] } as SapApi;
vi.mock('@/hooks/useGateApis', () => ({ useGateApis: () => ({ apis: config.api ? [config.api] : [], selectedApi: config.api }) }));
vi.mock('@/lib/auth', () => ({ useAuth: () => ({ can: () => true }) }));
vi.mock('@/lib/sapConnection', () => ({ ensureSapConnectionLoaded: vi.fn(), getSapConnection: () => ({ middlewareUrl: 'http://localhost:8080' }), useSapConnection: () => ({ middlewareUrl: 'http://localhost:8080' }) }));
vi.mock('@/lib/sapSession', () => ({ useSapSession: () => null, getSapSessionHeaders: () => ({}), markSapSessionActive: vi.fn(), markSapSessionExpired: vi.fn() }));
vi.mock('@/lib/sapCallLog', () => ({ logTag: () => ({}) }));
vi.mock('@/lib/receiptUpdates', () => ({ useReceiptUpdates: vi.fn() }));
const fetchMock = vi.fn();
const response = (data: unknown, status = 200) => new Response(JSON.stringify(data), { status });
const receipt = { GateId: '2007260141', Plant: '2007', InvoiceNo: 'INV-141', SpecialReference: 'HEADER-REFERENCE', Lines: [{ Material: 'MAT-1', Quantity: 7, ExtraValue: 'EXTRA-1' }, { Material: 'MAT-2', Quantity: 9, ExtraValue: 'EXTRA-2' }] };
beforeEach(() => { config.api = api; fetchMock.mockReset(); vi.stubGlobal('fetch', fetchMock); setUserScope(null); });
afterEach(() => { cleanup(); vi.unstubAllGlobals(); setUserScope(null); });

it('reads the selected receipt on a later page, shows every item and additional values, and closes without writes', async () => {
  fetchMock.mockResolvedValueOnce(response({ value: [{ GateId: '2007260100', Plant: '2007' }], '@odata.nextLink': 'Headers?$expand=Lines&$skiptoken=1' })).mockResolvedValueOnce(response({ value: [receipt] }));
  const onClose = vi.fn();
  render(<ApprovalReceiptViewDialog gateId="2007260141" receiptType="DSR" onClose={onClose} />);
  expect(await screen.findByText('MAT-2')).toBeInTheDocument();
  expect(screen.getByText('MAT-1')).toBeInTheDocument();
  expect(screen.getByText('HEADER-REFERENCE')).toBeInTheDocument();
  expect(screen.getByLabelText('DC/Invoice Number')).toHaveValue('INV-141');
  expect(screen.getByText('EXTRA-2')).toBeInTheDocument();
  expect(screen.getByText('7')).toBeInTheDocument();
  expect(screen.getByText('9')).toBeInTheDocument();
  expect([...document.querySelectorAll('input,textarea')].every(input => input.hasAttribute('readonly'))).toBe(true);
  fireEvent.click(screen.getAllByRole('button', { name: /^Close$/ })[0]);
  expect(onClose).toHaveBeenCalledTimes(1);
  expect(fetchMock).toHaveBeenCalledTimes(2);
  expect(fetchMock.mock.calls.map(call => call[1].headers['x-sap-path'])).toEqual([endpoint, endpoint + '&$skiptoken=1']);
  expect(fetchMock.mock.calls.every(call => !call[1].body && !call[1].method && call[1].credentials === 'omit')).toBe(true);
});

it('keeps a receipt outside the assigned plant hidden', async () => {
  setUserScope({ userId: 'u', ready: true, plant: { id: 'p2', code: '2008', name: 'Plant 2008' }, role: { id: 'r', name: 'Approver', is_master: false } });
  fetchMock.mockResolvedValue(response({ value: [receipt] }));
  render(<ApprovalReceiptViewDialog gateId="2007260141" receiptType="DMR" onClose={vi.fn()} />);
  await waitFor(() => expect(screen.getByRole('status')).toHaveTextContent('not found'));
  expect(screen.queryByText('HEADER-REFERENCE')).not.toBeInTheDocument();
  expect(screen.queryByText('MAT-1')).not.toBeInTheDocument();
});

it('rejects partial results from a failed later page and retries read-only', async () => {
  fetchMock.mockResolvedValueOnce(response({ value: [receipt], '@odata.nextLink': 'Headers?$expand=Lines&$skiptoken=1' })).mockResolvedValueOnce(response({ error: { message: 'Later page failed' } }, 503));
  render(<ApprovalReceiptViewDialog gateId="2007260141" receiptType="DER" onClose={vi.fn()} />);
  expect(await screen.findByRole('alert')).toHaveTextContent('Later page failed');
  expect(screen.queryByText('MAT-1')).not.toBeInTheDocument();
  fetchMock.mockResolvedValueOnce(response({ value: [receipt] }));
  fireEvent.click(screen.getByRole('button', { name: 'Retry' }));
  expect(await screen.findByText('MAT-1')).toBeInTheDocument();
  expect(fetchMock).toHaveBeenCalledTimes(3);
});

it('reports missing settings without issuing a SAP request', async () => {
  config.api = null;
  render(<ApprovalReceiptViewDialog gateId="2007260141" receiptType="DMR" onClose={vi.fn()} />);
  expect(screen.getByRole('alert')).toHaveTextContent('No Get DMR API configured');
  await waitFor(() => expect(fetchMock).not.toHaveBeenCalled());
});

it('shows an empty line list without inventing items', async () => {
  fetchMock.mockResolvedValue(response({ value: [{ ...receipt, Lines: [] }] }));
  render(<ApprovalReceiptViewDialog gateId="2007260141" receiptType="DMR" onClose={vi.fn()} />);
  expect(await screen.findByText('No line items returned by SAP.')).toBeInTheDocument();
  expect(screen.queryByText('MAT-1')).not.toBeInTheDocument();
});

it('expands configured line navigation when the saved endpoint contains only headers without changing settings', async () => {
  const savedEndpoint = '/sap/opu/odata4/example/0001/Headers?$filter=Plant%20eq%20%272007%27';
  config.api = { ...api, endpoint: savedEndpoint };
  fetchMock.mockResolvedValue(response({ value: [receipt] }));
  render(<ApprovalReceiptViewDialog gateId="2007260141" receiptType="DMR" onClose={vi.fn()} />);
  expect(await screen.findByText('MAT-2')).toBeInTheDocument();
  const requested = new URL(fetchMock.mock.calls[0][1].headers['x-sap-path'], 'https://sap.example.test');
  expect(requested.searchParams.get('$expand')).toBe('Lines');
  expect(requested.searchParams.get('$filter')).toBe("Plant eq '2007'");
  expect(config.api.endpoint).toBe(savedEndpoint);
  expect(fetchMock.mock.calls[0][1].body).toBeUndefined();
});