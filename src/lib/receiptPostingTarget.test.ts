import { expect, it } from 'vitest';
import { receiptPostingTargetAllowed, receiptPostingTargetOptions } from './receiptPostingTarget';

it('DMR allows GRN and rejects SES', () => {
  expect(receiptPostingTargetAllowed('DMR', 'GRN')).toBe(true);
  expect(receiptPostingTargetAllowed('DMR', 'SES')).toBe(false);
  expect(receiptPostingTargetOptions('DMR')).toEqual(['Manual', 'GRN']);
});

it('DSR allows SES and rejects GRN', () => {
  expect(receiptPostingTargetAllowed('DSR', 'SES')).toBe(true);
  expect(receiptPostingTargetAllowed('DSR', 'GRN')).toBe(false);
  expect(receiptPostingTargetOptions('DSR')).toEqual(['Manual', 'SES']);
});

it('DER retains both existing targets', () => {
  expect(receiptPostingTargetOptions('DER')).toEqual(['Manual', 'GRN', 'SES']);
});