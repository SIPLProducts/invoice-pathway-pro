import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { useState } from 'react';
import { afterEach, expect, it } from 'vitest';
import { MultiSelectFilter } from '@/components/MultiSelectFilter';

afterEach(cleanup);
function Filter() {
  const [value, onChange] = useState<string[]>([]);
  return <><MultiSelectFilter label="Plant filter" allLabel="All plants" options={[{ value: '2007', label: '2007' }, { value: '2008', label: '2008' }, { value: '2009', label: '2009', disabled: true }]} value={value} onChange={onChange} /><output data-testid="selection">{value.join(',')}</output></>;
}
it('keeps multiple options selected until cleared', () => {
  render(<Filter />);
  fireEvent.click(screen.getByRole('button', { name: 'Plant filter' }));
  fireEvent.click(screen.getByRole('checkbox', { name: '2007' }));
  fireEvent.click(screen.getByRole('checkbox', { name: '2008' }));
  expect(screen.getByTestId('selection')).toHaveTextContent('2007,2008');
  expect(screen.getByRole('checkbox', { name: '2007' })).toBeChecked();
  fireEvent.click(screen.getByRole('button', { name: 'Clear filters' }));
  expect(screen.getByTestId('selection').textContent).toBe('');
});
it('selects all enabled options and supports the mixed state', () => {
  render(<Filter />);
  fireEvent.click(screen.getByRole('button', { name: 'Plant filter' }));
  fireEvent.click(screen.getByRole('checkbox', { name: '2007' }));
  expect(screen.getByRole('checkbox', { name: 'Select all Plant filter' })).toBePartiallyChecked();
  fireEvent.click(screen.getByRole('checkbox', { name: 'Select all Plant filter' }));
  expect(screen.getByTestId('selection')).toHaveTextContent('2007,2008');
  expect(screen.getByRole('checkbox', { name: '2009' })).toBeDisabled();
  fireEvent.click(screen.getByRole('checkbox', { name: 'Select all Plant filter' }));
  expect(screen.getByTestId('selection').textContent).toBe('');
});