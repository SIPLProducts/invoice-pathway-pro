/** Restrict operational targets without mutating historical SAP postings. */
export function receiptPostingTargetAllowed(type: string | null | undefined, kind: string): boolean {
  if (type === 'DMR') return kind === 'GRN';
  if (type === 'DSR') return kind === 'SES';
  return kind === 'GRN' || kind === 'SES';
}

export function receiptPostingTargetOptions(type: string): string[] {
  return ['Manual', ...['GRN', 'SES'].filter(kind => receiptPostingTargetAllowed(type, kind))];
}