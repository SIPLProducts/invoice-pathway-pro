import { Fragment, useEffect, useMemo, useState } from 'react';
import { ChevronDown, ChevronRight, Layers3, Loader2, Save, ShieldCheck } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { toast } from 'sonner';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/lib/auth';
import type { PermissionRow, RoleRow, ScreenRow } from '@/lib/rbac';
import { groupPermissionScreens, loadPermissionMatrix, permissionActions, permissionChecked, permissionPages, setAllPermissions, setPermissionAction, visiblePermissionActions, type PermissionMatrix } from '@/lib/permissionMatrix';

interface Props { roles: RoleRow[]; screens: ScreenRow[]; permissions: PermissionRow[]; loading: boolean; reload: () => void }
const labels = { view: 'View', create: 'Create', edit: 'Edit', delete: 'Delete' };

export function PermissionsTab({ roles, screens, permissions, loading, reload }: Props) {
  const { can, refresh } = useAuth();
  const editable = can('role_management', 'edit');
  const selectableRoles = useMemo(() => roles.filter(r => !r.is_master), [roles]);
  const groups = useMemo(() => groupPermissionScreens(screens), [screens]);
  const [roleId, setRoleId] = useState('');
  const [matrix, setMatrix] = useState<PermissionMatrix>({});
  const [saving, setSaving] = useState(false);
  const [collapsed, setCollapsed] = useState<Record<string, boolean>>({});
  useEffect(() => { if (!roleId && selectableRoles.length) setRoleId(selectableRoles[0].id); }, [roleId, selectableRoles]);
  useEffect(() => { setMatrix(loadPermissionMatrix(screens, permissions, roleId)); }, [screens, permissions, roleId]);
  const disabled = !editable || loading || saving || !roleId;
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
  const allState = (entries: ScreenRow[]) => permissionChecked(entries.flatMap(s => visiblePermissionActions(s).map(a => !!matrix[s.id]?.[a])));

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
    <div className="overflow-hidden rounded-lg border bg-card">
      <div className="portal-header-strip flex items-center gap-2"><Layers3 className="h-4 w-4" /><h3 className="text-sm font-semibold">Modules and screens</h3></div>
      <div className="max-h-[65vh] overflow-auto">
        <table className="w-full min-w-[700px] table-fixed text-sm">
          <thead className="sticky top-0 z-10 bg-muted text-xs text-muted-foreground">
            <tr><th className="w-[45%] px-4 py-3 text-left font-semibold">Modules and screens</th>{permissionActions.map(a => <th key={a} className="px-2 py-3 text-center font-semibold">{labels[a]}</th>)}<th className="px-2 py-3 text-center font-semibold">All</th></tr>
          </thead>
          <tbody>
            {loading ? <tr><td colSpan={6} className="py-12 text-center"><Loader2 aria-label="Loading permissions" className="mx-auto h-5 w-5 animate-spin text-muted-foreground" /></td></tr> : !groups.length ? <tr><td colSpan={6} className="py-12 text-center text-muted-foreground">No screens available</td></tr> : groups.map(group => {
              const groupAll = allState(group.screens);
              return <Fragment key={group.key}>
                <tr className="border-y border-border bg-muted">
                  <th scope="row" className="px-2 py-1.5 text-left"><Button variant="ghost" size="sm" className="h-auto min-h-9 w-full justify-start gap-2 whitespace-normal text-left font-semibold" aria-expanded={!collapsed[group.key]} aria-label={`${collapsed[group.key] ? 'Expand' : 'Collapse'} ${group.name}`} onClick={() => setCollapsed(c => ({...c,[group.key]:!c[group.key]}))}>{collapsed[group.key] ? <ChevronRight className="h-4 w-4 shrink-0" /> : <ChevronDown className="h-4 w-4 shrink-0" />}{group.name}</Button></th>
                  {permissionActions.map(action => {
                    const state = permissionChecked(group.screens.map(s => !!matrix[s.id]?.[action]));
                    return <td key={action} className="px-2 py-2 text-center"><Checkbox checked={state} disabled={disabled} aria-label={`${group.name} module ${labels[action]}`} onCheckedChange={() => setMatrix(m => setPermissionAction(m,group.screens,action,state !== true))} /></td>;
                  })}
                  <td className="px-2 py-2 text-center"><Checkbox checked={groupAll} disabled={disabled} aria-label={`${group.name} module all permissions`} onCheckedChange={() => setMatrix(m => setAllPermissions(m,group.screens,groupAll !== true))} /></td>
                </tr>
                {!collapsed[group.key] && group.screens.map(s => {
                  const all = allState([s]);
                  const name = s.key === 'gate_entries' ? 'OCR Capture' : s.name;
                  return <tr key={s.id} className="border-b border-border/70 bg-card hover:bg-muted/30">
                    <th scope="row" className="px-4 py-3 pl-10 text-left font-normal">
                      <div className="font-medium text-foreground">{name}</div>
                      {permissionPages[s.key] && <div className="mt-1 flex flex-wrap gap-x-3 gap-y-1 text-xs leading-5 text-muted-foreground">{permissionPages[s.key].map(page => <span key={page}>{page}</span>)}</div>}
                      {s.key === 'approvals' && <label className="mt-2 inline-flex items-center gap-2 text-xs font-medium text-primary"><Checkbox checked={!!matrix[s.id]?.approve} disabled={disabled} aria-label="Approvals Approve / Reject DMR" onCheckedChange={() => setMatrix(m => setPermissionAction(m,[s],'approve',!m[s.id]?.approve))} />Approve / Reject DMR</label>}
                    </th>
                    {permissionActions.map(action => <td key={action} className="px-2 py-3 text-center"><Checkbox checked={!!matrix[s.id]?.[action]} disabled={disabled} aria-label={`${name} ${labels[action]}`} onCheckedChange={() => setMatrix(m => setPermissionAction(m,[s],action,!m[s.id]?.[action]))} /></td>)}
                    <td className="px-2 py-3 text-center"><Checkbox checked={all} disabled={disabled} aria-label={`${name} all permissions`} onCheckedChange={() => setMatrix(m => setAllPermissions(m,[s],all !== true))} /></td>
                  </tr>;
                })}
              </Fragment>;
            })}
          </tbody>
        </table>
      </div>
    </div>
  </div>;
}
