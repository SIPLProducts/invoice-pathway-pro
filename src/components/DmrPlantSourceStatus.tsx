import { useState } from 'react';
import { RefreshCw } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { useAuth } from '@/lib/auth';
import { dmrPlantCommand } from '@/lib/dmrPlantCommands';
import { toast } from 'sonner';
import { MessageInfo } from './MessageInfo';

export function DmrPlantSourceStatus({ loading, error, refresh, allowSync = false, onSynced }: { loading: boolean; error: string; refresh: () => void; allowSync?: boolean; onSynced?: () => void }) {
  const { can } = useAuth();
  const [busy, setBusy] = useState(false);
  async function sync() {
    if (busy) return;
    setBusy(true);
    try {
      await dmrPlantCommand({ action: 'sync' });
      window.dispatchEvent(new Event('dmr-plants-changed'));
      refresh(); onSynced?.();
      toast.success('Plants refreshed from DMR');
    } catch (e) { toast.error(e instanceof Error ? e.message : 'Plants could not be refreshed.'); }
    finally { setBusy(false); }
  }
  return <div className="flex flex-wrap items-center gap-2">
    {loading && <p role="status" className="text-sm text-muted-foreground">Loading DMR plants…</p>}
    {error && <><MessageInfo summary="DMR plant check failed"><p>{error}</p><p>Resolve the issue above, then retry the plant check. This will not submit or post a receipt.</p></MessageInfo><Button variant="outline" onClick={refresh}>Retry plants</Button></>}
    {allowSync && can('user_management', 'create') && <Button variant="outline" disabled={busy || loading} onClick={() => void sync()}><RefreshCw className={busy ? 'h-4 w-4 animate-spin' : 'h-4 w-4'}/>{busy ? 'Refreshing plants…' : 'Refresh plants from DMR'}</Button>}
  </div>;
}