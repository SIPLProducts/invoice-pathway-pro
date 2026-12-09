import type { Approval } from './receiptApprovals';
import type { DecisionHistoryEntry } from './approvalPeople';
import { receiptApproverRows, type ReceiptApprovers } from './receiptApprovers';

export function approvalMatrix(approval: Approval, approvers: ReceiptApprovers[], history: DecisionHistoryEntry[]) {
  const people = receiptApproverRows(approvers, approval);
  const decisions = history.filter(x => x.round === approval.round && (x.action === 'approve' || x.action === 'reject'));
  const levels = approval.role_ids.map((_, index) => {
    const level = index + 1;
    const decision = decisions.filter(x => x.level === level).sort((a,b) => b.created_at.localeCompare(a.created_at) || b.id.localeCompare(a.id))[0];
    const current = approval.status === 'Pending' && approval.current_level === level;
    const stage = decision?.action === 'reject' || (approval.status === 'Rejected' && level === approval.current_level) ? 'Rejected' : decision?.action === 'approve' ? 'Approved' : current ? 'Awaiting approval' : approval.status === 'Rejected' && level > approval.current_level ? 'Not reached' : approval.status === 'Approved' || level < approval.current_level ? 'Completed · decision unavailable' : 'Upcoming';
    return { level, people: people.filter(x => x.level === level), current, stage, approvedBy: decision?.action === 'approve' ? decision : undefined, rejectedBy: decision?.action === 'reject' ? decision : undefined };
  });
  const current = approval.status === 'Pending' ? levels.find(x => x.level === approval.current_level) : undefined;
  const next = current ? levels.find(x => x.level === current.level + 1) : undefined;
  const summary = approval.status === 'Approved' ? 'All levels approved' : approval.status === 'Rejected' ? `Rejected at Level ${approval.current_level}` : `Awaiting approval at Level ${approval.current_level}`;
  return { levels, current, next, summary };
}