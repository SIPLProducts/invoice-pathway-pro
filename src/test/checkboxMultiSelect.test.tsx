import { useState } from 'react';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, expect, it } from 'vitest';
import { CheckboxMultiSelect } from '@/components/CheckboxMultiSelect';

afterEach(cleanup);
function Harness() {
  const [value, setValue] = useState<string[]>(['old']);
  return <><CheckboxMultiSelect label="Plants" placeholder="Select plants" value={value} onChange={setValue} options={[
    { value: '2007', label: '2007' }, { value: '2008', label: '2008' },
    { value: 'inactive', label: 'Inactive', disabled: true }, { value: 'old', label: 'Previously assigned', disabled: true, removable: true },
  ]} /><output aria-label="Selection">{value.join(',')}</output></>;
}
it('selects all eligible options only, retains historical selections, and clears all', () => {
  render(<Harness />);
  fireEvent.click(screen.getByRole('button', { name: 'Plants' }));
  fireEvent.click(screen.getByRole('button', { name: 'Select all' }));
  expect(screen.getByLabelText('Selection').textContent).toBe('old,2007,2008');
  expect(screen.getByRole('checkbox', { name: 'Inactive — Plants' })).not.toBeChecked();
  expect(screen.getByRole('checkbox', { name: 'Inactive — Plants' })).toBeDisabled();
  fireEvent.click(screen.getByRole('button', { name: 'Unselect all' }));
  expect(screen.getByLabelText('Selection').textContent).toBe('');
  expect(screen.getByRole('checkbox', { name: 'Previously assigned — Plants' })).toBeDisabled();
});
it('allows individual unchecking and exposes a partial bulk selection', () => {
  render(<Harness />);
  fireEvent.click(screen.getByRole('button', { name: 'Plants' }));
  fireEvent.click(screen.getByRole('checkbox', { name: '2007 — Plants' }));
  expect(screen.getByLabelText('Selection').textContent).toBe('old,2007');
  expect(screen.getByRole('checkbox', { name: 'All Plants' })).toBePartiallyChecked();
  fireEvent.click(screen.getByRole('checkbox', { name: '2007 — Plants' }));
  fireEvent.click(screen.getByRole('checkbox', { name: 'Previously assigned — Plants' }));
  expect(screen.getByLabelText('Selection').textContent).toBe('');
});