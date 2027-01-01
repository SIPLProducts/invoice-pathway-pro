import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { afterEach, expect, it, vi } from 'vitest';
import { DmrRowActions } from '@/components/DmrRowActions';
import { RequirePermission } from '@/components/RequirePermission';
import { TooltipProvider } from '@/components/ui/tooltip';
import { screenPermissionAllowed } from '@/lib/screenAccess';

const auth = vi.hoisted(() => ({ keys: ['dmr_all', 'dmr_create'] }));
vi.mock('@/lib/auth', () => ({ useAuth: () => ({ loading: false, can: (key: string, action = 'view') => screenPermissionAllowed(
  Object.fromEntries(auth.keys.map(key => [key, { view: true }])), key, action as 'view',
) }) }));
vi.mock('@/components/GrnReprintButton', () => ({ GrnReprintButton: () => null }));
afterEach(() => { cleanup(); auth.keys = ['dmr_all', 'dmr_create']; });

function open(path = '/dmr/sap-gate-entries') {
  const permissions = Object.fromEntries(auth.keys.map(key => [key, { view: true }]));
  render(<TooltipProvider><MemoryRouter initialEntries={[path]}><Routes>
    <Route path='/dmr/sap-gate-entries' element={<RequirePermission screen='dmr_all'>
      <DmrRowActions row={{ gate_id: '2007269999' }} gateId='2007269999' apis={[]}
        displayAvailable={screenPermissionAllowed(permissions, 'dmr_display')}
        onHistory={vi.fn()} onPreview={vi.fn()} onSubmitApproval={vi.fn()} />
    </RequirePermission>} />
    <Route path='/dmr/:id' element={<RequirePermission screen='dmr_display'><p>Read-only receipt details</p></RequirePermission>} />
    <Route path='/dmr/new' element={<p>Create receipt</p>} />
  </Routes></MemoryRouter></TooltipProvider>);
}

it.each([['dmr_all', 'dmr_create'], ['dmr_all']])('All DMR viewers with grants %j can use the eye action and open details', async (...keys) => {
  auth.keys = keys;
  open();
  fireEvent.click(screen.getByRole('button', { name: 'Actions for DMR 2007269999' }));
  const display = screen.getByRole('link', { name: 'Display DMR' });
  expect(display).toHaveAttribute('href', '/dmr/2007269999');
  fireEvent.click(display);
  expect(await screen.findByText('Read-only receipt details')).toBeInTheDocument();
});

it('direct detail navigation uses the same All DMR access', () => {
  auth.keys = ['dmr_all'];
  open('/dmr/2007269999');
  expect(screen.getByText('Read-only receipt details')).toBeInTheDocument();
});

it('Create-only access cannot bypass the All DMR requirement', async () => {
  auth.keys = ['dmr_create'];
  open('/dmr/2007269999');
  expect(await screen.findByText('Create receipt')).toBeInTheDocument();
  expect(screen.queryByText('Read-only receipt details')).not.toBeInTheDocument();
});

it('inline actions target the new selected receipt and disabled actions never run', () => {
  const history = vi.fn();
  const attachments = vi.fn();
  const approval = vi.fn();
  const control = (gateId: string, disabled = false) => <TooltipProvider><MemoryRouter>
    <DmrRowActions inline disabled={disabled} row={{ GateId: gateId }} gateId={gateId} apis={[]} displayAvailable
      onHistory={() => history(gateId)} onAttachments={() => attachments(gateId)} onPreview={vi.fn()} onSubmitApproval={() => approval(gateId)} />
  </MemoryRouter></TooltipProvider>;
  const { rerender } = render(control('DR1'));
  expect(screen.getByRole('link', { name: 'Display DMR' })).toHaveAttribute('href', '/dmr/DR1');
  fireEvent.click(screen.getByRole('button', { name: 'History' }));
  expect(history).toHaveBeenLastCalledWith('DR1');
  rerender(control('DR2'));
  expect(screen.getByRole('link', { name: 'Display DMR' })).toHaveAttribute('href', '/dmr/DR2');
  fireEvent.click(screen.getByRole('button', { name: 'History' }));
  fireEvent.click(screen.getByRole('button', { name: 'Invoice attachments' }));
  fireEvent.click(screen.getByRole('button', { name: 'Submit for approval' }));
  expect(history).toHaveBeenLastCalledWith('DR2');
  expect(attachments).toHaveBeenLastCalledWith('DR2');
  expect(approval).toHaveBeenLastCalledWith('DR2');
  rerender(control('', true));
  for (const name of ['Display DMR', 'History', 'Invoice attachments', 'Submit for approval']) {
    expect(screen.getByRole('button', { name })).toBeDisabled();
    fireEvent.click(screen.getByRole('button', { name }));
  }
  expect(history).toHaveBeenCalledTimes(2);
  expect(attachments).toHaveBeenCalledTimes(1);
  expect(approval).toHaveBeenCalledTimes(1);
});