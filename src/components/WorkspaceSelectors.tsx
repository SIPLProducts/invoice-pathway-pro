import { useAuth } from '@/lib/auth';
import { workspacePlantLabel } from '@/lib/userScope';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';

export function WorkspaceSelectors({ beforeChange }: { beforeChange: () => Promise<boolean> }) {
  const { plants, availableRoles, selectedPlant, selectedRole, selectPlant, selectRole, loading } = useAuth();
  const change = async (kind: 'plant' | 'role', id: string) => {
    if (id === (kind === 'plant' ? selectedPlant?.id : selectedRole?.id)) return;
    if (!await beforeChange()) return;
    if (kind === 'plant') selectPlant(id); else selectRole(id);
  };
  return <div className="flex min-w-0 flex-1 items-center gap-2 sm:flex-none">
    <Select value={selectedPlant?.id ?? ''} onValueChange={id => void change('plant', id)} disabled={loading || !plants.length}>
      <SelectTrigger aria-label="Workspace Plant" className="h-9 min-w-0 flex-1 sm:w-44 sm:flex-none"><SelectValue placeholder={loading ? 'Loading plants…' : 'No assigned plant'} /></SelectTrigger>
      <SelectContent>{plants.map(p => <SelectItem key={p.id} value={p.id}>{workspacePlantLabel(p)}</SelectItem>)}</SelectContent>
    </Select>
    <Select value={selectedRole?.id ?? ''} onValueChange={id => void change('role', id)} disabled={loading || !availableRoles.length}>
      <SelectTrigger aria-label="Workspace Role" className="h-9 min-w-0 flex-1 sm:w-40 sm:flex-none"><SelectValue placeholder={loading ? 'Loading roles…' : 'No assigned role'} /></SelectTrigger>
      <SelectContent>{availableRoles.map(r => <SelectItem key={r.id} value={r.id}>{r.name}</SelectItem>)}</SelectContent>
    </Select>
  </div>;
}
