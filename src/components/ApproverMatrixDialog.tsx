import { useEffect, useState } from 'react';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { RefreshCw } from 'lucide-react';
import { supabase } from '@/integrations/supabase/client';
import { loadReceiptApprovers } from '@/lib/receiptApprovers';
import { loadDecisionHistory, personLabel } from '@/lib/approvalPeople';
import { approvalMatrix } from '@/lib/approvalMatrix';
import { useReceiptUpdates } from '@/lib/receiptUpdates';

type Matrix = ReturnType<typeof approvalMatrix>;
function LevelPeople({ level }: { level: Matrix['levels'][number] }) {
  return <span>{level.people.map((person,index) => <span key={index} className="block break-words">{person.name}{person.userId !== '—' ? ` · ${person.userId}` : ''}</span>)}</span>;
}

export function ApproverMatrixDialog({ gateId, onClose }: { gateId:string; onClose:()=>void }) {
  const [data,setData]=useState<{ matrix:Matrix; round:number; roleBased:boolean }|null>(null);
  const [loading,setLoading]=useState(true);
  const [error,setError]=useState('');
  const [version,setVersion]=useState(0);
  useReceiptUpdates(()=>setVersion(x=>x+1));
  useEffect(()=>{
    let cancelled=false;setLoading(true);setError('');setData(null);
    async function load() {
      try {
        const [result,approvers,history]=await Promise.all([
          supabase.from('receipt_approvals').select('*').eq('gate_id',gateId).maybeSingle(),
          loadReceiptApprovers([gateId]),loadDecisionHistory(gateId),
        ]);
        if(result.error)throw result.error;
        if(!result.data)throw new Error('Approval request unavailable');
        if(!cancelled)setData({matrix:approvalMatrix(result.data,approvers,history),round:result.data.round,roleBased:!result.data.approver_user_ids});
      } catch { if(!cancelled)setError('Approver matrix could not be loaded.'); }
      finally { if(!cancelled)setLoading(false); }
    }
    void load();return()=>{cancelled=true;};
  },[gateId,version]);
  return <Dialog open onOpenChange={open=>{if(!open)onClose();}}><DialogContent className="max-h-[85dvh] max-w-4xl overflow-y-auto"><DialogHeader><DialogTitle className="break-words pr-6">Approver matrix — {gateId}</DialogTitle><DialogDescription>{data ? `Round ${data.round} · ${data.matrix.summary}` : 'Approval stages'}</DialogDescription></DialogHeader>
    {loading ? <p role="status">Loading approver matrix…</p> : error ? <div className="flex flex-wrap items-center gap-2"><p role="alert" className="text-sm text-destructive">{error}</p><Button variant="outline" onClick={()=>setVersion(x=>x+1)}>Retry</Button></div> : data && <>
      {data.roleBased&&<p className="text-sm text-muted-foreground">Role-based approval round</p>}<div className="flex items-start justify-between gap-3"><div className="min-w-0 space-y-2 text-sm">
        {data.matrix.current ? <><p className="font-semibold text-primary">Currently with · Level {data.matrix.current.level}</p><LevelPeople level={data.matrix.current}/>{data.matrix.next ? <><p className="font-medium">Next level · Level {data.matrix.next.level}</p><LevelPeople level={data.matrix.next}/></> : <p className="text-muted-foreground">Final level</p>}</> : <p className="font-semibold">{data.matrix.summary}</p>}
      </div><Button variant="outline" size="icon" aria-label="Refresh approver matrix" title="Refresh approver matrix" onClick={()=>setVersion(x=>x+1)}><RefreshCw aria-hidden="true" className="h-4 w-4"/></Button></div>
      <table aria-label="Approval level matrix" className="w-full table-fixed text-left text-xs sm:text-sm"><colgroup><col className="w-[12%]"/><col className="w-[14%]"/><col className="w-[24%]"/><col className="w-[25%]"/><col className="w-[25%]"/></colgroup><thead className="border-b text-muted-foreground"><tr>{['Level','User ID','Name','Approved by','Stage'].map(label=><th key={label} scope="col" className="break-words px-1 py-2 font-medium sm:px-2">{label}</th>)}</tr></thead><tbody>{data.matrix.levels.map(level=><tr key={level.level} aria-current={level.current?'step':undefined} className={`border-b ${level.current?'bg-muted text-primary':''}`}>
        <td className="break-words px-1 py-3 align-top font-medium sm:px-2">Level {level.level}</td>
        <td colSpan={2} className="px-1 py-3 align-top sm:px-2"><div className="space-y-2">{level.people.map((person,index)=><div key={index} className="grid grid-cols-[14fr_24fr] gap-1 sm:gap-2"><span className="break-words">{person.userId}</span><span className="break-words">{person.name}</span></div>)}</div></td>
        <td className="break-words px-1 py-3 align-top sm:px-2">{level.approvedBy ? personLabel(level.approvedBy) : '—'}</td>
        <td className="break-words px-1 py-3 align-top sm:px-2"><Badge variant="outline" className="max-w-full whitespace-normal break-words text-xs">{level.stage}</Badge>{level.rejectedBy&&<p className="mt-2">Rejected by: {personLabel(level.rejectedBy)}</p>}</td>
      </tr>)}</tbody></table>
    </>}
  </DialogContent></Dialog>;
}