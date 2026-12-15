import { useBrandLoading } from "@/hooks/useBrandLoading";
import { useEffect, useState } from 'react';
import { Loader2, Save } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { MessageInfo } from '@/components/MessageInfo';
import { RECEIPT_TYPES, type ReceiptType } from '@/lib/receiptEntry';
import { receiptTypeLabel, type WorklistType } from '@/lib/receiptWorklist';
import { supabase } from '@/integrations/supabase/client';
import { dmrPlantCommand } from '@/lib/dmrPlantCommands';
import { alertError, alertSuccess, confirmAction } from '@/lib/alerts';
import { notifyReceiptUpdate, useReceiptUpdates } from '@/lib/receiptUpdates';

export function ReceiptTypeCorrection({ gateId, editable }: { gateId: string; editable: boolean }) {
  const [saved, setSaved] = useState<WorklistType>('Unknown');
  const [selected, setSelected] = useState<ReceiptType>('DMR');
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  useBrandLoading(busy, "Updating receipt type…", 10);
  const [error, setError] = useState('');
  const [revision, setRevision] = useState(0);
  useReceiptUpdates(() => setRevision(value => value + 1));
  useEffect(() => {
    let cancelled = false;
    setLoading(true); setError('');
    void (async () => {
      try {
        const result = await supabase.from('receipt_records').select('receipt_type').eq('gate_id', gateId).maybeSingle();
        if (result.error) throw result.error;
        if (cancelled) return;
        const type = receiptTypeLabel(result.data?.receipt_type);
        setSaved(type); if (type !== 'Unknown') setSelected(type);
      } catch (e) {
        if (!cancelled) setError(e && typeof e === 'object' && 'message' in e ? String(e.message) : 'Receipt type could not be loaded.');
      } finally { if (!cancelled) setLoading(false); }
    })();
    return () => { cancelled = true; };
  }, [gateId, revision]);
  const save = async () => {
    if (!editable || loading || busy || error || saved === 'Unknown' || selected === saved) return;
    setBusy(true);
    try {
      if (!await confirmAction('Change receipt type?', [
        { label: 'Gate ID', value: gateId }, { label: 'Change', value: `${saved} → ${selected}` },
        { label: 'Scope', value: 'Only the app receipt type changes. SAP data and original history remain unchanged. Approval, posting or linked invoice history blocks this correction.' },
      ], 'Save type', 'warning', 'Discard')) { setSelected(saved); return; }
      await dmrPlantCommand({ action: 'correctType', gateId, expectedType: saved, receiptType: selected });
      setSaved(selected); notifyReceiptUpdate();
      await alertSuccess('Receipt type updated', [{ label: 'Gate ID', value: gateId }, { label: 'Type', value: selected }]);
    } catch (e) { await alertError('Receipt type not changed', e instanceof Error ? e.message : 'Receipt type correction failed.'); }
    finally { setBusy(false); }
  };
  return <div className="mb-4 flex flex-wrap items-end gap-3 border-b pb-4">
    <div className="w-40 space-y-1">
      <label htmlFor="receipt-type-correction" className="text-sm font-medium">Receipt type</label>
      <Select value={selected} onValueChange={value => { if (value === 'DMR' || value === 'DSR' || value === 'DER') setSelected(value); }} disabled={!editable || loading || busy || !!error || saved === 'Unknown'}>
        <SelectTrigger id="receipt-type-correction"><SelectValue /></SelectTrigger>
        <SelectContent>{RECEIPT_TYPES.map(type => <SelectItem key={type.id} value={type.id}>{type.id}</SelectItem>)}</SelectContent>
      </Select>
    </div>
    <Button variant="success" onClick={save} disabled={!editable || loading || busy || !!error || saved === 'Unknown' || selected === saved}>
      {busy || loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />} Save type
    </Button>
    <span className="text-sm text-muted-foreground">Saved type: {loading ? 'Loading…' : error ? 'Unavailable' : saved}</span>
    {error && <MessageInfo summary="Receipt type unavailable.">{error}</MessageInfo>}
    {!loading && !error && saved === 'Unknown' && <MessageInfo summary="Registration required.">An administrator must verify and register this receipt before its type can be changed.</MessageInfo>}
  </div>;
}