import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from '@/components/ui/dialog';
import { ApprovalDecisionHistory } from './ApprovalDecisionHistory';

export function ApprovalCommentsDialog({ gateId, onClose }: { gateId: string; onClose: () => void }) {
  return <Dialog open onOpenChange={open => { if (!open) onClose(); }}><DialogContent className="max-h-[85dvh] overflow-y-auto"><DialogHeader><DialogTitle className="break-words pr-6">Approval comments — {gateId}</DialogTitle><DialogDescription>Submission and approval comments</DialogDescription></DialogHeader><ApprovalDecisionHistory gateId={gateId} commentsOnly /></DialogContent></Dialog>;
}