import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { InvoiceTotalField } from '@/components/InvoiceTotalField';
afterEach(cleanup);
describe('conditional invoice total entry', () => {
  it('does not offer an input or edit action after successful capture', () => {
    render(<InvoiceTotalField value={162183.01} />);
    expect(screen.getByRole('textbox', { name: 'Total Invoice Value' })).toHaveAttribute('readonly');
    expect(screen.queryByRole('button', { name: 'Add Total Invoice Value manually' })).not.toBeInTheDocument();
    expect(screen.queryByLabelText('Enter Total Invoice Value')).not.toBeInTheDocument();
  });
  it('shows failed capture first, reveals input on edit and commits only valid confirmed entry', () => {
    const commit = vi.fn(); render(<InvoiceTotalField allowManual onCommit={commit} />);
    expect(screen.getByText('Unable to capture Total Invoice Value. Do you want to add it manually?')).toBeInTheDocument();
    expect(screen.queryByLabelText('Enter Total Invoice Value')).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Add Total Invoice Value manually' }));
    fireEvent.change(screen.getByLabelText('Enter Total Invoice Value'), { target: { value: '-1' } });
    fireEvent.click(screen.getByRole('button', { name: 'Confirm invoice value' }));
    expect(commit).not.toHaveBeenCalled(); expect(screen.getByRole('alert')).toHaveTextContent('0 or more');
    fireEvent.change(screen.getByLabelText('Enter Total Invoice Value'), { target: { value: '173213.41' } });
    fireEvent.click(screen.getByRole('button', { name: 'Confirm invoice value' }));
    expect(commit).toHaveBeenCalledExactlyOnceWith(173213.41);
    expect(screen.queryByLabelText('Enter Total Invoice Value')).not.toBeInTheDocument();
  });
  it('cancel never commits and read-only views cannot add a total', () => {
    const commit = vi.fn(); render(<InvoiceTotalField allowManual onCommit={commit} />);
    fireEvent.click(screen.getByRole('button', { name: 'Add Total Invoice Value manually' }));
    fireEvent.change(screen.getByLabelText('Enter Total Invoice Value'), { target: { value: '100' } });
    fireEvent.click(screen.getByRole('button', { name: 'Cancel invoice value' }));
    expect(commit).not.toHaveBeenCalled(); expect(screen.queryByLabelText('Enter Total Invoice Value')).not.toBeInTheDocument();
  });
});
