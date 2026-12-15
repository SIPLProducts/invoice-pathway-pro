import { useEffect, useRef, useState } from 'react';
import { Plus } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { useBrandLoading } from '@/hooks/useBrandLoading';
import { manualPlantCode, registerManualUserPlant, selectableManualPlant } from '@/lib/manualUserPlant';
import type { PlantRow } from '@/lib/rbac';

export function ManualUserPlantEntry({ plants, canCreate, disabled, onSelected, onBusyChange }: {
  plants: PlantRow[]; canCreate: boolean; disabled: boolean;
  onSelected: (plant: PlantRow) => void; onBusyChange: (busy: boolean) => void;
}) {
  const [value, setValue] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const controller = useRef<AbortController | null>(null);
  useBrandLoading(busy, 'Adding plant…', 10);
  useEffect(() => () => controller.current?.abort(), []);
  async function add() {
    if (controller.current || disabled) return;
    try {
      const code = manualPlantCode(value);
      const existing = selectableManualPlant(plants, code);
      if (existing) { onSelected(existing); setValue(''); setError(''); return; }
      if (!canCreate) throw new Error('Plant-create permission is required to add a new plant.');
      const request = new AbortController();
      controller.current = request;
      setBusy(true); onBusyChange(true); setError('');
      const timeout = setTimeout(() => request.abort(), 30000);
      try {
        const plant = await registerManualUserPlant(code, request.signal);
        if (!request.signal.aborted) { onSelected(plant); setValue(''); }
      } finally { clearTimeout(timeout); }
    } catch (e) {
      setError(controller.current?.signal.aborted ? 'Plant request timed out. Refresh plants before retrying.' : e instanceof Error ? e.message : (e as { message?: string })?.message ?? 'Could not add plant.');
    } finally { controller.current = null; setBusy(false); onBusyChange(false); }
  }
  return <div className="space-y-1">
    <div className="flex min-w-0 gap-2">
      <Input aria-label="Manual plant code" placeholder="Enter plant code" value={value} maxLength={128} disabled={disabled || busy} aria-invalid={!!error} aria-describedby={error ? 'manual-plant-error' : undefined} onChange={e => { setValue(e.target.value); setError(''); }} onKeyDown={e => { if (e.key === 'Enter') { e.preventDefault(); void add(); } }} className="min-w-0 flex-1" />
      <Button type="button" variant="outline" size="icon" title="Add plant" aria-label="Add plant" aria-busy={busy} disabled={disabled || busy || !value.trim()} onClick={() => void add()}><Plus className="h-4 w-4" /></Button>
    </div>
    {error && <p id="manual-plant-error" role="alert" className="text-xs text-destructive">{error}</p>}
  </div>;
}
