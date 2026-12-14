import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom';
import { afterEach, describe, expect, it, vi } from 'vitest';
import OCRCapture from '@/pages/OCRCapture';
import { transferredInvoices } from '@/lib/dmrAttachments';

vi.mock('@/lib/auth', () => ({ useAuth: () => ({ user: { id: 'ocr-type-user' } }) }));
vi.mock('@/lib/sapConnection', () => ({ useSapConnection: () => ({}) }));
vi.mock('@/lib/workspaceEdits', () => ({ useWorkspaceEdits: () => {} }));
vi.mock('@/lib/sapApisStore', () => ({ useSapApis: () => [{
  name: 'Create DMR', method: "POST", status: "Active", endpoint: '/sap/example/GateHeader',
  requestHeaderFields: [{ key: 'Plant', label: 'Plant', type: 'string' }, { key: 'Remarks', label: 'Remarks', type: 'string' }],
  requestItemFields: [{ key: 'Material', label: 'Material', type: 'string' }],
}] }));
vi.mock('@/integrations/supabase/client', () => ({ supabase: { functions: { invoke: vi.fn().mockResolvedValue({
  data: { header: { Plant: '2007', Remarks: 'Same field note' }, items: [], confidence: {} }, error: null,
}) } } }));

function Destination() {
  const location = useLocation();
  const state = location.state as { invoiceToken?: string } | null;
  const files = transferredInvoices('ocr-type-user', state?.invoiceToken);
  return <p>Transferred originals: {files.map(file => file.name).join(', ')}</p>;
}

afterEach(cleanup);

describe('OCR receipt-type originals', () => {
  it.each(['DMR', 'DSR', 'DER'] as const)('%s transfers the original invoice into its create tab', async (type) => {
    render(<MemoryRouter initialEntries={['/ocr']}><Routes>
      <Route path='/ocr' element={<OCRCapture />} /><Route path='/dmr/new' element={<Destination />} />
    </Routes></MemoryRouter>);
    fireEvent.click(screen.getByRole('radio', { name: new RegExp(`^${type} `) }));
    const upload = document.querySelector('input[aria-label="Upload invoice pages"]');
    if (!upload) throw new Error('Invoice upload missing');
    fireEvent.change(upload, { target: { files: [new File(['invoice original'], `${type.toLowerCase()}.pdf`, { type: 'application/pdf' })] } });
    fireEvent.click(screen.getByRole('button', { name: 'Extract with AI' }));
    await screen.findByText(`Transferred originals: ${type.toLowerCase()}.pdf`);
  });
});
