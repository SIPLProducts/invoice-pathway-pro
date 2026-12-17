import { useAuth } from '@/lib/auth';
import { allowsMultiplePlants, workspacePlantLabel } from '@/lib/userScope';
import { CheckboxMultiSelect } from '@/components/CheckboxMultiSelect';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { useWorkspacePlantWarning } from '@/lib/workspaceEdits';
import { AlertTriangle } from 'lucide-react';

export function WorkspaceSelectors({ beforeChange }: { beforeChange: () => Promise<boolean> }) {
  const { plants, selectablePlants, selectedPlants, selectPlants, availableRoles, selectedPlant, selectedRole, selectPlant, selectRole, loading } = useAuth();
  const warning = useWorkspacePlantWarning();
  const triggerProps = { id: 'workspace-plant-control', 'aria-describedby': warning ? 'workspace-plant-warning' : undefined, 'aria-invalid': !!warning,
    className: warning ? 'border-destructive bg-destructive/10 ring-2 ring-destructive/30' : '' };
  const change = async (kind: 'plant' | 'role', id: string) => {
    if (id === (kind === 'plant' ? selectedPlant?.id : selectedRole?.id)) return;
    if (!await beforeChange()) return;
    if (kind === 'plant') selectPlant(id); else selectRole(id);
  };
  return <div className="flex min-w-0 flex-1 flex-wrap items-center gap-2 sm:flex-none sm:max-w-[22rem]">
    <div className="min-w-0 flex-1 sm:w-44 sm:flex-none">
    {allowsMultiplePlants(selectedRole) ? <CheckboxMultiSelect triggerProps={triggerProps} label="Workspace Plant" placeholder="Select plants" options={selectablePlants.map(p => ({ value: p.id, label: workspacePlantLabel(p) }))} value={selectedPlants.map(p => p.id)} disabled={loading || !selectablePlants.length} onChange={ids => { void (async () => { if (await beforeChange()) selectPlants(ids); })(); }} /> : <Select value={selectedPlant?.id ?? ''} onValueChange={id => void change('plant', id)} disabled={loading || !plants.length}>
      <SelectTrigger {...triggerProps} aria-label="Workspace Plant" className={`h-9 min-w-0 w-full ${triggerProps.className}`}><SelectValue placeholder={loading ? 'Loading plants…' : 'No assigned plant'} /></SelectTrigger>
      <SelectContent>{plants.map(p => <SelectItem key={p.id} value={p.id}>{workspacePlantLabel(p)}</SelectItem>)}</SelectContent>
    </Select>}
    </div>
    <Select value={selectedRole?.id ?? ''} onValueChange={id => void change('role', id)} disabled={loading || !availableRoles.length}>
      <SelectTrigger aria-label="Workspace Role" className="h-9 min-w-0 flex-1 sm:w-40 sm:flex-none"><SelectValue placeholder={loading ? 'Loading roles…' : 'No assigned role'} /></SelectTrigger>
      <SelectContent>{availableRoles.map(r => <SelectItem key={r.id} value={r.id}>{r.name}</SelectItem>)}</SelectContent>
    </Select>
    {warning && <p id="workspace-plant-warning" role="alert" className="flex w-full min-w-0 items-start gap-1.5 text-xs font-medium text-destructive">
      <AlertTriangle aria-hidden="true" className="mt-0.5 h-3.5 w-3.5 shrink-0" /><span>{warning}</span>
    </p>}
  </div>;
}
