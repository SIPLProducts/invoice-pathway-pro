import { fireEvent, render, screen, cleanup, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom';
import { MissingApprovalHierarchyNotice } from '@/components/MissingApprovalHierarchyNotice';

const mocks = vi.hoisted(() => ({ load: vi.fn(), permission: true }));
vi.mock('@/lib/auth', () => ({ useAuth: () => ({ can: () => mocks.permission }) }));
vi.mock('@/lib/receiptPosting', () => ({ loadReceiptPostings: mocks.load }));
const row = { GateId: '2008260142', Plant: '2008', GateStatus: '' };
function Destination() { const location = useLocation(); return <output>{location.pathname + location.search}</output>; }
function open(type = 'DMR') {
  return render(<MemoryRouter initialEntries={['/dmr']}><Routes><Route path="/dmr" element={<MissingApprovalHierarchyNotice gateId="2008260142" plantCode="2008" receiptType={type} row={row}/>}/><Route path="/grn/new" element={<Destination/>}/><Route path="/ses/new" element={<Destination/>}/></Routes></MemoryRouter>);
}
beforeEach(() => { mocks.permission = true; mocks.load.mockReset().mockResolvedValue([]); });
afterEach(cleanup);
it.each([['DMR', 'Open Create GRN', '/grn/new'], ['DSR', 'Open Service Entry', '/ses/new']])('%s navigates with the selected receipt only after a successful status read', async (type, label, path) => {
  open(type); fireEvent.click(await screen.findByRole('link', { name: label }));
  expect(screen.getByRole('status')).toHaveTextContent(`${path}?gate=2008260142`);
  expect(mocks.load).toHaveBeenCalledExactlyOnceWith('2008260142');
});
it('does not offer navigation during a failed read and recovers on explicit retry', async () => {
  mocks.load.mockRejectedValueOnce(new Error('Read denied')); open();
  await screen.findByRole('alert'); expect(screen.queryByRole('link')).toBeNull();
  fireEvent.click(screen.getByRole('button', { name: 'Retry posting status' }));
  await screen.findByRole('link', { name: 'Open Create GRN' }); expect(mocks.load).toHaveBeenCalledTimes(2);
});
it('does not offer navigation before the read completes', async () => {
  let finish: ((jobs: []) => void) | undefined;
  mocks.load.mockImplementation(() => new Promise(resolve => { finish = resolve; })); open();
  expect(screen.queryByRole('link')).toBeNull(); finish?.([]);
  await waitFor(() => expect(screen.getByRole('link', { name: 'Open Create GRN' })).toBeInTheDocument());
});