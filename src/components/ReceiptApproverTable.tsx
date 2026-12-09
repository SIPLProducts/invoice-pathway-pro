import type { Approval } from '@/lib/receiptApprovals';
import { receiptApproverRows, type ReceiptApprovers } from '@/lib/receiptApprovers';

export function ReceiptApproverTable({ approval, approvers, error }: { approval: Approval; approvers: ReceiptApprovers[]; error?: string }) {
  if (error) return <p role="alert" className="max-w-sm break-words text-sm text-destructive">{error}</p>;
  return <table aria-label={`Approvers for ${approval.gate_id}`} className="w-full table-fixed text-left text-sm">
    <colgroup><col className="w-20"/><col className="w-20"/><col/></colgroup>
    <thead className="text-xs text-muted-foreground"><tr><th scope="col" className="pb-2 pr-2 font-medium">Levels</th><th scope="col" className="pb-2 pr-2 font-medium">User ID</th><th scope="col" className="pb-2 font-medium">Name</th></tr></thead>
    <tbody>{receiptApproverRows(approvers, approval).map((person, index) => <tr key={`${person.level}:${index}`} aria-current={person.current ? 'step' : undefined} className={person.current ? 'bg-muted font-semibold text-primary' : ''}><td className="py-1.5 pr-2 align-top" title={person.status}>Level {person.level}</td><td className="break-words py-1.5 pr-2 align-top">{person.userId}</td><td className="break-words py-1.5 align-top">{person.name}</td></tr>)}</tbody>
  </table>;
}