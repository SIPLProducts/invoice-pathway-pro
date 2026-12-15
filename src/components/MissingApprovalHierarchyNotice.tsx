import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight } from 'lucide-react';
import { Button } from './ui/button';
import { MessageInfo } from './MessageInfo';
import { useAuth } from '@/lib/auth';
import { loadReceiptPostings, type Posting } from '@/lib/receiptPosting';
import { missingHierarchyPosting } from '@/lib/missingHierarchyPosting';

export function MissingApprovalHierarchyNotice({ gateId, plantCode, receiptType, row, approvalStatus }: {
  gateId: string; plantCode: string; receiptType: string; row: Record<string, unknown> | null; approvalStatus?: string;
}) {
  const { can } = useAuth();
  const [result, setResult] = useState<{ gateId: string; jobs: Posting[]; error: string } | null>(null);
  const [version, setVersion] = useState(0);
  useEffect(() => {
    let cancelled = false;
    setResult(null);
    loadReceiptPostings(gateId).then(jobs => { if (!cancelled) setResult({ gateId, jobs, error: '' }); })
      .catch(() => { if (!cancelled) setResult({ gateId, jobs: [], error: 'Posting status could not be checked. Retry before posting.' }); });
    return () => { cancelled = true; };
  }, [gateId, version]);
  const checked = result?.gateId === gateId ? result : null;
  const choice = missingHierarchyPosting(receiptType, gateId, row, checked?.jobs ?? [], approvalStatus,
    can(receiptType === 'DSR' ? 'ses_create' : 'grn_create', 'create'));
  return <section aria-label="Missing approval hierarchy" className="space-y-3">
    <MessageInfo summary={`Approval hierarchy is not configured in User Management for plant ${plantCode} and receipt type ${receiptType}.`} destructive={false}>
      <p>Approval submission is unavailable. An unsubmitted receipt can be posted manually through {receiptType === 'DSR' ? 'Service Entry' : 'Create GRN'} if you have posting permission.</p>
      <p>Review the receipt and click Post on that screen. SAP status, plant restrictions and duplicate-posting checks still apply.</p>
    </MessageInfo>
    {!checked ? <p role="status" className="text-sm text-muted-foreground">Checking posting status…</p> : checked.error ? <div className="space-y-2"><p role="alert" className="text-sm text-destructive">{checked.error}</p><Button variant="outline" onClick={() => setVersion(value => value + 1)}>Retry posting status</Button></div> : choice.path ?
      <Button variant="outline" asChild><Link to={choice.path}>{receiptType === 'DSR' ? 'Open Service Entry' : 'Open Create GRN'}<ArrowRight aria-hidden="true" className="h-4 w-4"/></Link></Button> : <p role="status" className="text-sm text-muted-foreground">{choice.reason}</p>}
  </section>;
}