import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { TooltipProvider } from '@/components/ui/tooltip';
import { GrnReprintButton } from '@/components/GrnReprintButton';
import type { SapApi } from '@/lib/sapApisStore';

const mocks = vi.hoisted(() => ({ read: vi.fn(), saved: vi.fn(), from: vi.fn() }));
vi.mock('@/lib/sapConfiguredRead', () => ({ readSapConfigured: mocks.read }));
vi.mock('@/integrations/supabase/client', () => ({ supabase: { from: (...args: unknown[]) => {
  mocks.from(...args);
  return { select: () => ({ eq: () => ({ eq: () => ({ eq: () => ({ abortSignal: mocks.saved }) }) }) }) };
} } }));

const gate = '2007260079';
const row = { receipt_type: 'DMR', GateId: gate, GateStatus: 'GR POSTED', _Item: [{ ItemNo: '10', InvoiceQuantity: '300', AcceptedQuantity: '300' }] };
const api = { name: 'Get Material Documents By Gate ID', method: 'GET', status: 'Active', endpoint: "/sap/service/Documents?$filter=GateId eq '{gate_id}'" } as SapApi;
const old = { GateId: gate, MaterialDoc: '5000001839', MaterialDocYear: '2026' };
const current = { GateId: gate, MaterialDoc: '5000001844', MaterialDocYear: '2026' };
const posting = { state: 'Posted', documents: [{ material_doc: '5000001844', material_doc_year: '2026' }], request_body: { Quantities: '10:250', StorageLocations: '10:ST00' } };
beforeEach(() => {
  vi.clearAllMocks();
  mocks.read.mockResolvedValue([old, { ...old, MaterialDoc: '5000001842', CancelRefDoc: old.MaterialDoc, CancelRefYear: '2026' }, current]);
  mocks.saved.mockResolvedValue({ data: [posting], error: null });
});
afterEach(cleanup);

it('reprint performs reads only and opens the latest document with its matching submitted quantity', async () => {
  const preview = vi.fn();
  render(<TooltipProvider><GrnReprintButton row={row} gateId={gate} childKey="_Item" apis={[api]} onPreview={preview} compact /></TooltipProvider>);
  fireEvent.click(screen.getByRole('button', { name: `Reprint GRN for DMR ${gate}` }));
  await waitFor(() => expect(preview).toHaveBeenCalledTimes(1));
  expect(preview.mock.calls[0][0].references).toEqual(['5000001844 / 2026']);
  expect(preview.mock.calls[0][0].items[0].acceptedQty).toBe('250');
  expect(mocks.read).toHaveBeenCalledTimes(1);
  expect(mocks.from.mock.calls).toEqual([['receipt_postings']]);
});

it('does not read or open a form for cancelled or empty statuses carrying an old document', () => {
  const preview = vi.fn();
  for (const GateStatus of ['', 'CANCELLED']) {
    const view = render(<GrnReprintButton row={{ ...row, GateStatus, MaterialDoc: '5000001839' }} gateId={gate} childKey="_Item" apis={[api]} onPreview={preview} />);
    view.unmount();
  }
  expect(mocks.read).not.toHaveBeenCalled();
  expect(mocks.from).not.toHaveBeenCalled();
  expect(preview).not.toHaveBeenCalled();
});

it('aborts a pending reprint if the row becomes cancelled and never opens a stale form', async () => {
  const preview = vi.fn();
  let finish: ((value: unknown[]) => void) | undefined;
  mocks.read.mockImplementation(() => new Promise(resolve => { finish = resolve; }));
  const props = { gateId: gate, childKey: '_Item', apis: [api], onPreview: preview };
  const view = render(<GrnReprintButton row={row} {...props} />);
  fireEvent.click(screen.getByRole('button', { name: `Reprint GRN for DMR ${gate}` }));
  const signal = mocks.read.mock.calls[0][2] as AbortSignal;
  view.rerender(<GrnReprintButton row={{ ...row, GateStatus: 'CANCELLED' }} {...props} />);
  expect(signal.aborted).toBe(true);
  finish?.([current]);
  await waitFor(() => expect(mocks.read).toHaveBeenCalledTimes(1));
  expect(preview).not.toHaveBeenCalled();
});

it('does not open an older document when the latest SAP reference is missing and reports actionable details', async () => {
  mocks.read.mockResolvedValue([old]);
  const preview = vi.fn();
  const error = vi.fn();
  render(<GrnReprintButton row={row} gateId={gate} childKey="_Item" apis={[api]} onPreview={preview} onError={error} />);
  fireEvent.click(screen.getByRole('button', { name: `Reprint GRN for DMR ${gate}` }));
  await waitFor(() => expect(error).toHaveBeenLastCalledWith(expect.stringContaining('no older document')));
  expect(preview).not.toHaveBeenCalled();
  expect(mocks.from.mock.calls).toEqual([['receipt_postings']]);
});