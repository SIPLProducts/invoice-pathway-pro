import { render, screen, waitFor, fireEvent, cleanup } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, expect, it, vi } from 'vitest';
import { SapLiveTable } from '@/components/SapLiveTable';
import { receiptEditable, receiptMatches } from '@/lib/receiptWorklist';
import { receiptReportMatches } from '@/lib/receiptReports';
import { matchesDmrSelections } from '@/lib/multiSelectFilter';
import type { SapApiSchema } from '@/lib/sapApiSchemas';
import type { SapApi } from '@/lib/sapApisStore';
const rows: Record<string, unknown>[] = Array.from({length:60}, (_,i) => ({ GateId: String(i), GateStatus: i%2 ? 'GR POSTED' : 'Open', receipt_type: i%2 ? 'DER' : 'DSR' }));
vi.mock('@/hooks/useSapProxy', () => ({ useSapProxy: () => ({ rows, loading:false, error:null, proxyConfigured:true, refresh:vi.fn() }) }));
vi.mock('@/lib/sapApisStore', () => ({ DEFAULT_GATE_RESPONSE_HEADER: [], DEFAULT_GATE_RESPONSE_ITEM: [], useSapApis: () => [] }));
const api = {name:'Get DMR List',rowKey:'GateId',keyField:'GateId'} as SapApi;
const schema: SapApiSchema = {id:'dmr', rowsPath:'value', label:'DMR', rowKey:'GateId', proxyPath:'/api/gate/headers',columns:[{path:'GateId',header:'DMR No'}]};
afterEach(cleanup);
it('reports only the current selected row, clears filtered-away selection and retains all export matches', async () => {
  const report = vi.fn();
  render(<MemoryRouter><SapLiveTable api={api} schema={schema} freezeHeader selectable onDataChange={report} /></MemoryRouter>);
  fireEvent.click(screen.getByRole('radio', { name: 'Select 59' }));
  await waitFor(() => expect(report.mock.lastCall?.[0].selected.map((row: Record<string, unknown>) => row.GateId)).toEqual(['59']));
  fireEvent.click(screen.getByRole('radio', { name: 'Select 58' }));
  await waitFor(() => expect(report.mock.lastCall?.[0].selected.map((row: Record<string, unknown>) => row.GateId)).toEqual(['58']));
  expect(report.mock.lastCall?.[0].rows).toHaveLength(60);
  fireEvent.change(screen.getByLabelText('Search DMR'), { target: { value: '59' } });
  await waitFor(() => expect(report.mock.lastCall?.[0].selected).toEqual([]));
  fireEvent.click(screen.getByRole('button', { name: 'Clear search' }));
  await waitFor(() => expect(report.mock.lastCall?.[0].rows).toHaveLength(60));
  expect(report.mock.lastCall?.[0].selected).toEqual([]);
  fireEvent.click(screen.getByRole('radio', { name: 'Select 59' }));
  await waitFor(() => expect(report.mock.lastCall?.[0].selected).toHaveLength(1));
  fireEvent.click(screen.getByRole('button', { name: 'Refresh' }));
  await waitFor(() => expect(report.mock.lastCall?.[0].selected).toEqual([]));
});
it('retains all multi-selected matches for export across pagination and search', async () => {
  const report = vi.fn();
  render(<MemoryRouter><SapLiveTable api={api} schema={schema} rowFilter={r => matchesDmrSelections(r, ['DSR', 'DER'], ['Open', 'GR Posted'], [], 'Plant')} onDataChange={report} /></MemoryRouter>);
  await waitFor(() => expect(report.mock.lastCall?.[0].rows).toHaveLength(60));
  fireEvent.click(screen.getByRole('button', { name: 'Next' }));
  await waitFor(() => expect(screen.getByText('Showing 26–50 of 60 entries')).toBeInTheDocument());
  expect(report.mock.lastCall?.[0].rows).toHaveLength(60);
  fireEvent.change(screen.getByLabelText('Search DMR'), { target: { value: '58' } });
  await waitFor(() => expect(report.mock.lastCall?.[0].rows.map((r: Record<string, unknown>) => r.GateId)).toEqual(['58']));
});
it('reports every filtered search match for export, not just the current page', async () => {
  const report = vi.fn();
  render(<MemoryRouter><SapLiveTable api={api} schema={schema} rowFilter={r => receiptMatches(r,'DSR','Open')} onDataChange={report} /></MemoryRouter>);
  await waitFor(() => expect(report.mock.lastCall?.[0].rows).toHaveLength(30));
  fireEvent.change(screen.getByLabelText('Search DMR'), {target:{value:'58'}});
  await waitFor(() => expect(report.mock.lastCall?.[0].rows.map((r: Record<string,unknown>) => r.GateId)).toEqual(['58']));
});
it('hides posted row editing while retaining open row editing', () => {
  render(<MemoryRouter><SapLiveTable api={api} schema={schema} editAllowed={receiptEditable} onEdit={vi.fn()} /></MemoryRouter>);
  expect(screen.getAllByRole('button',{name:/^Edit$/}).length).toBe(12);
});
it('exports every posted report match across pages and respects a changed report filter', async () => {
  const report = vi.fn();
  const { rerender } = render(<MemoryRouter><SapLiveTable api={api} schema={schema} rowFilter={r => receiptReportMatches(r,'GRN posted')} onDataChange={report} /></MemoryRouter>);
  await waitFor(() => expect(report.mock.lastCall?.[0].rows).toHaveLength(30));
  expect(report.mock.lastCall?.[0].rows.at(-1).GateId).toBe('1');
  rerender(<MemoryRouter><SapLiveTable api={api} schema={schema} rowFilter={r => receiptReportMatches(r,'Cancelled')} onDataChange={report} /></MemoryRouter>);
  await waitFor(() => expect(report.mock.lastCall?.[0].rows).toHaveLength(0));
});


it('reports Remarks columns without dropping EntryType from the original SAP data', async () => {
  const report = vi.fn();
  const entry = { ...rows[0], EntryType: 'OUT', Remarks: 'Checked invoice' };
  rows[0] = entry;
  try {
    render(<MemoryRouter><SapLiveTable api={api} schema={schema} columnFilter={column => column.path.toLowerCase().replace(/_/g, '') !== 'entrytype'} onDataChange={report} /></MemoryRouter>);
    await waitFor(() => expect(report.mock.lastCall?.[0].rows).toHaveLength(60));
    expect(report.mock.lastCall?.[0].columns.map((column: { path: string }) => column.path)).toContain('Remarks');
    expect(report.mock.lastCall?.[0].columns.map((column: { path: string }) => column.path)).not.toContain('EntryType');
    expect(report.mock.lastCall?.[0].rows.find((row: { GateId: string }) => row.GateId === '0').EntryType).toBe('OUT');
  } finally {
    rows[0] = { GateId: '0', GateStatus: 'Open', receipt_type: 'DSR' };
  }
});
