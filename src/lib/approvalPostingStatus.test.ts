import { expect, it } from 'vitest';
import { sapReceiptPosted } from './approvalPostingStatus';
it('recognizes actual manually posted GRN status and material references', () => {
  expect(sapReceiptPosted({ GateStatus: 'GR POSTED' }, 'GRN')).toBe(true);
  expect(sapReceiptPosted({ MaterialDoc: '5000000151' }, 'GRN')).toBe(true);
  expect(sapReceiptPosted({ GateStatus: 'OPEN', MaterialDoc: '0' }, 'GRN')).toBe(false);
});
it('keeps SES status independent of GRN', () => {
  expect(sapReceiptPosted({ GateStatus: 'GR POSTED' }, 'SES')).toBe(false);
  expect(sapReceiptPosted({ ServiceEntrySheet: '151' }, 'SES')).toBe(true);
  expect(sapReceiptPosted({ GateStatus: 'SES POSTED' }, 'SES')).toBe(true);
});