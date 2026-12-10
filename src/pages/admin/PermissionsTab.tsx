import { useEffect, useMemo, useState } from 'react';
import { ChevronDown, ChevronRight, Layers3, Loader2, Save, ShieldCheck } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { toast } from 'sonner';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/lib/auth';
import type { PermissionRow, RoleRow, ScreenRow } from '@/lib/rbac';
import { groupPermissionScreens, loadPermissionMatrix, permissionChecked, setAllPermissions, setPermissionAction, type PermissionMatrix } from '@/lib/permissionMatrix';

interface Props { roles: RoleRow[]; screens: ScreenRow[]; permissions: PermissionRow[]; loading: boolean; reload: () => void }
const labels = { view: 'View', create: 'Create', edit: 'Edit', delete: 'Delete' };

export function PermissionsTab({ roles, screens, permissions, loading, reload }: Props) {
  const { can, refresh } = useAuth();
  const editable = can('screen_permissions', 'edit');
  const selectableRoles = useMemo(() => roles.filter(r => !r.is_master), [roles]);
  const groups = useMemo(() => groupPermissionScreens(screens), [screens]);
  const [roleId, setRoleId] = useState('');
  const [matrix, setMatrix] = useState<PermissionMatrix>({});
  const [saving, setSaving] = useState(false);
  const [collapsed, setCollapsed] = useState<Record<string, boolean>>({});
  useEffect(() => { if (!roleId && selectableRoles.length) setRoleId(selectableRoles[0].id); }, [roleId, selectableRoles]);
  useEffect(() => { setMatrix(loadPermissionMatrix(screens, permissions, roleId)); }, [screens, permissions, roleId]);
  const disabled = !editable || loading || saving || !roleId || !screens.length;
  const save = async () => {
    if (disabled) return;
    setSaving(true);
    try {
      const rows = screens.map(s => ({role_id:roleId, screen_id:s.id, can_view:matrix[s.id]?.view ?? false, can_create:matrix[s.id]?.create ?? false, can_edit:matrix[s.id]?.edit ?? false, can_delete:matrix[s.id]?.delete ?? false, can_approve:matrix[s.id]?.approve ?? false}));
      const {error} = await supabase.from('screen_permissions').upsert(rows, {onConflict:'role_id,screen_id'});
      if (error) throw error;
      toast.success('Permissions saved');
      reload();
      void refresh();
    } catch (error) { toast.error(error instanceof Error ? error.message : 'Unable to save permissions'); }
    finally { setSaving(false); }
  };
  const allState = (group: (typeof groups)[number]) => permissionChecked(group.entries.flatMap(entry => entry.actions.map(a => entry.screen ? !!matrix[entry.screen.id]?.[a] : false)));

  return <div className="space-y-4">
    <div className="flex flex-wrap items-end gap-3">
      <div className="w-full sm:w-64 space-y-1.5">
        <label htmlFor="permission-role" className="text-xs font-semibold text-muted-foreground">Role</label>
        <Select value={roleId} onValueChange={setRoleId} disabled={loading || saving}>
          <SelectTrigger id="permission-role" className="h-10"><SelectValue placeholder="Select role" /></SelectTrigger>
          <SelectContent>{selectableRoles.map(r => <SelectItem key={r.id} value={r.id}>{r.name}</SelectItem>)}</SelectContent>
        </Select>
      </div>
      {editable && <Button variant="success" size="sm" className="sm:ml-auto" onClick={() => void save()} disabled={disabled}>{saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />} {saving ? 'Saving…' : 'Save permissions'}</Button>}
    </div>
    <div className="flex items-center gap-2 text-xs text-muted-foreground"><ShieldCheck className="h-4 w-4 shrink-0" /><span>Master administrator · Full access · Protected</span></div>
    {loading ? <div className="py-12"><Loader2 aria-label="Loading permissions" className="mx-auto h-5 w-5 animate-spin text-muted-foreground" /></div> : !groups.length ? <p className="py-8 text-sm text-muted-foreground">No screens available</p> : <div className="grid grid-cols-1 items-start gap-4 lg:grid-cols-2">
      {groups.map(group => {
        const groupState = allState(group);
        const missingScreens = group.entries.some(entry => !entry.screen);
        return <section key={group.key} aria-label={group.name.endsWith('Module') ? group.name : `${group.name} module`} className={`overflow-hidden rounded-lg border bg-card ${group.key === 'admin' ? 'lg:col-span-2' : ''}`}>
          <div className="portal-header-strip flex items-center justify-between gap-3">
            <div className="flex min-w-0 items-center gap-2">
              <Button variant="ghost" size="icon" className="h-7 w-7 shrink-0 text-inherit" aria-expanded={!collapsed[group.key]} aria-label={`${collapsed[group.key] ? 'Expand' : 'Collapse'} ${group.name}`} onClick={() => setCollapsed(c => ({...c,[group.key]:!c[group.key]}))}>
                {collapsed[group.key] ? <ChevronRight /> : <ChevronDown />}
              </Button>
              <Layers3 className="h-4 w-4 shrink-0" /><h3 className="min-w-0 break-words text-sm font-semibold">{group.name}</h3>
            </div>
            <label className="flex shrink-0 items-center gap-2 text-xs font-medium"><Checkbox checked={groupState} disabled={disabled || missingScreens} aria-label={`${group.name} all permissions`} onCheckedChange={() => setMatrix(m => setAllPermissions(m,group.screens,groupState !== true))} />Select all</label>
          </div>
          {!collapsed[group.key] && <div>
            {missingScreens && <p role="status" className="border-b bg-muted/40 px-4 py-2 text-xs text-muted-foreground">Some screens need the permissions update before access can be changed.</p>}
            <div className="grid grid-cols-[minmax(0,1fr)_64px_minmax(100px,1fr)] items-center gap-2 border-b bg-muted/40 px-4 py-2 text-xs font-semibold text-muted-foreground"><span>Screen</span><span className="text-center">Access</span><span>Actions</span></div>
            {group.entries.map(entry => {
              const {screen: s, name} = entry;
              const actions = entry.actions.filter(a => a !== 'view');
              return <div key={entry.key} className="grid grid-cols-[minmax(0,1fr)_64px_minmax(100px,1fr)] items-center gap-2 border-b px-4 py-3 last:border-0 hover:bg-muted/20">
                <div className="min-w-0"><span className="break-words text-sm font-medium">{name}</span>{!s && <span className="mt-1 block text-xs text-muted-foreground">Update required</span>}</div>
                <div className="flex justify-center"><Checkbox checked={s ? !!matrix[s.id]?.view : false} disabled={disabled || !s} aria-label={`${name} Access`} onCheckedChange={() => { if (s) setMatrix(m => setPermissionAction(m,[s],'view',!m[s.id]?.view)); }} /></div>
                <div className="flex flex-wrap gap-x-4 gap-y-2">{actions.length ? actions.map(action => <label key={action} className="inline-flex items-center gap-2 text-xs"><Checkbox checked={s ? !!matrix[s.id]?.[action] : false} disabled={disabled || !s} aria-label={`${name} ${action === 'approve' ? 'Approve / Reject DMR' : labels[action]}`} onCheckedChange={() => { if (s) setMatrix(m => setPermissionAction(m,[s],action,!m[s.id]?.[action])); }} />{action === 'approve' ? 'Approve / Reject DMR' : labels[action]}</label>) : <span className="text-xs text-muted-foreground">—</span>}</div>
              </div>;
            })}
          </div>}
        </section>;
      })}
    </div>}
  </div>;
}
