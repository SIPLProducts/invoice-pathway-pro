import { useState } from 'react';
import { Pencil } from 'lucide-react';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { invoiceNumber, invoiceAmount } from '@/lib/invoiceTotals';

export function InvoiceTotalField({ value, allowManual = false, onCommit, disabled = false, lowConfidence = false, saved = false }: {
  value?: number; allowManual?: boolean; onCommit?: (value: number) => void; disabled?: boolean; lowConfidence?: boolean; saved?: boolean;
}) {
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState('');
  const [attempted, setAttempted] = useState(false);
  const number = invoiceNumber(draft);
  return <section className="space-y-2" aria-label="Invoice total capture">
    <label className="block text-xs font-medium">Total Invoice Value</label>
    {editing ? <>
      <Input aria-label="Enter Total Invoice Value" inputMode="decimal" value={draft} disabled={disabled}
        aria-invalid={attempted && number === undefined} onChange={event => setDraft(event.target.value)} className="h-9 text-right font-mono" />
      {attempted && number === undefined && <p role="alert" className="text-xs text-destructive">Enter a valid Total Invoice Value of 0 or more.</p>}
      <div className="flex gap-2">
        <Button type="button" size="sm" variant="success" disabled={disabled} onClick={() => { setAttempted(true); if (number !== undefined) { onCommit?.(number); setEditing(false); } }}>Confirm invoice value</Button>
        <Button type="button" size="sm" variant="outline" disabled={disabled} onClick={() => setEditing(false)}>Cancel invoice value</Button>
      </div>
    </> : <>
      {value !== undefined ? <Input aria-label="Total Invoice Value" readOnly value={invoiceAmount(value)} className="h-9 text-right font-mono" />
        : <p role="status" className="text-xs text-muted-foreground">{saved ? 'No invoice base amount is saved. If capture failed, do you want to add it manually?' : 'Unable to capture Total Invoice Value. Do you want to add it manually?'}</p>}
      {allowManual && onCommit && <Button type="button" size="icon" variant="ghost" aria-label="Add Total Invoice Value manually" disabled={disabled}
        onClick={() => { setDraft(value === undefined ? '' : String(value)); setAttempted(false); setEditing(true); }}><Pencil className="h-4 w-4" /></Button>}
    </>}
    {lowConfidence && value !== undefined && <p role="status" className="text-xs text-warning">Low-confidence invoice total. Check it against the invoice before saving.</p>}
  </section>;
}
