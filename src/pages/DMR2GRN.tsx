import { useMemo } from 'react';
import { useQuery } from '@tanstack/react-query';
import { useSearchParams } from 'react-router-dom';
import { ArrowDown, ArrowUp, RefreshCw } from 'lucide-react';
import * as XLSX from 'xlsx';
import { PageHeader } from '@/components/PageHeader';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { FileActionButton } from '@/components/ui/file-action-button';
import { useSapApis } from '@/lib/sapApisStore';
import { readSapScoped } from '@/lib/sapConfiguredRead';
import { scopeKey, scopeRows, scopeReady, useUserScope } from '@/lib/userScope';
import { DMR2GRN_API, DMR2GRN_FIELDS, dmrTrackerRows, dmrTrackerExport } from '@/lib/dmr2grn';
import { getPath } from '@/lib/getPath';
import { formatDateDisplay } from '@/lib/formatDate';
import { useBrandLoading } from '@/hooks/useBrandLoading';

export default function DMR2GRN() {
  const scope = useUserScope();
  const workspaceKey = scopeKey(scope);
  const apis = useSapApis();
  const api = apis.find(entry => entry.name === DMR2GRN_API);
  const [params, setParams] = useSearchParams();
  const search = params.get('q') ?? '';
  const fields = (api?.responseHeaderFields ?? DMR2GRN_FIELDS).filter(f => f.showInTable !== false);
  const sort = fields.some(f => f.key === params.get('sort')) ? params.get('sort')! : 'SiteDocumentNo';
  const descending = params.get('dir') === 'desc';
  const enabled = !scope || scopeReady(scope);
  const query = useQuery({
    queryKey: ['dmr2grn', api, workspaceKey], enabled,
    queryFn: ({ signal }) => {
      if (!api) throw new Error(`Configure ${DMR2GRN_API} in SAP API Settings.`);
      return readSapScoped(api, api.endpoint, signal);
    }, retry: false, refetchOnWindowFocus: false, refetchOnReconnect: false,
  });
  useBrandLoading(query.isFetching, 'Loading DMR2GRN…');
  const rows = useMemo(() => dmrTrackerRows(scopeRows(query.data ?? [], api, scope), search, sort, descending), [query.data, api, workspaceKey, search, sort, descending]);
  const pageCount = Math.max(1, Math.ceil(rows.length / 25));
  const requestedPage = Number(params.get('page') ?? 1);
  const page = Math.min(pageCount, Number.isInteger(requestedPage) && requestedPage > 0 ? requestedPage : 1);
  const pageRows = rows.slice((page - 1) * 25, page * 25);
  const change = (values: Record<string, string>) => setParams(current => {
    const next = new URLSearchParams(current);
    Object.entries(values).forEach(([key, value]) => value ? next.set(key, value) : next.delete(key));
    return next;
  });
  const exportRows = () => {
    const workbook = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(workbook, XLSX.utils.json_to_sheet(dmrTrackerExport(rows, fields)), 'DMR2GRN');
    XLSX.writeFile(workbook, 'DMR2GRN.xlsx');
  };
  return <div className="min-w-0 space-y-4">
    <PageHeader title="DMR2GRN" actions={<>
      <FileActionButton label="Download Excel" size="sm" disabled={!rows.length || query.isFetching || query.isError} onAction={exportRows} />
      <Button variant="outline" size="sm" disabled={!enabled || query.isFetching} onClick={() => void query.refetch()}><RefreshCw className="h-4 w-4" />Refresh</Button>
    </>} />
    <section className="glass-card min-w-0 border bg-card">
      <div className="portal-header-strip flex flex-wrap items-center justify-between gap-3 border-b px-4 py-3">
        <h2 className="text-sm font-semibold">DMR to GRN / SES Tracker</h2>
        <Input aria-label="Search DMR2GRN" placeholder="Search document, PO, vendor, material…" className="w-full sm:w-80" value={search} onChange={e => change({ q: e.target.value, page: '' })} />
      </div>
      {!enabled ? <p role="status" className="p-6 text-sm text-muted-foreground">Select a Plant and Role to view DMR2GRN.</p>
        : query.isFetching ? <p role="status" className="p-6 text-sm text-muted-foreground">Loading all DMR2GRN records…</p>
        : query.isError ? <div role="alert" className="space-y-3 p-6"><p className="text-sm text-destructive">{query.error.message}</p><Button variant="outline" size="sm" onClick={() => void query.refetch()}>Retry</Button></div>
        : <>
          <div className="flex flex-wrap justify-between gap-2 px-4 py-3 text-xs text-muted-foreground"><span>{rows.length} matching records</span><span>Read-only · {query.dataUpdatedAt > 0 ? `Updated ${new Date(query.dataUpdatedAt).toLocaleTimeString()}` : ''}</span></div>
          <div className="max-w-full overflow-x-auto scrollbar-thin"><table aria-label="DMR2GRN records" className="w-full text-sm">
            <thead className="bg-muted/40"><tr>{fields.map(field => <th key={field.key} className="whitespace-nowrap border-b px-3 py-2 text-left text-xs"><Button variant="ghost" size="sm" className="h-auto p-0 text-xs" onClick={() => change({ sort: field.key, dir: sort === field.key && !descending ? 'desc' : 'asc', page: '' })}>{field.label}{sort === field.key && (descending ? <ArrowDown className="h-3 w-3" /> : <ArrowUp className="h-3 w-3" />)}</Button></th>)}</tr></thead>
            <tbody>{pageRows.map((row, index) => <tr key={JSON.stringify([row.SiteDocumentNo, row.ItemNo, index])} className="border-b last:border-0 hover:bg-muted/30">{fields.map(field => {
              const value = getPath(row, field.key);
              const text = value == null || value === '' ? '—' : field.type === 'date' ? formatDateDisplay(value) : String(value);
              return <td key={field.key} className={`whitespace-nowrap px-3 py-2 ${field.align === 'right' ? 'text-right tabular-nums' : ''}`}>{text}</td>;
            })}</tr>)}</tbody>
          </table></div>
          {!rows.length && <p className="p-8 text-center text-sm text-muted-foreground">{search ? 'No records match your search.' : 'No DMR2GRN records found for the selected plant.'}</p>}
          <div className="flex items-center justify-between gap-3 px-4 py-3 text-xs"><span>Page {page} of {pageCount}</span><div className="flex gap-2"><Button size="sm" variant="outline" disabled={page <= 1} onClick={() => change({ page: String(page - 1) })}>Previous</Button><Button size="sm" variant="outline" disabled={page >= pageCount} onClick={() => change({ page: String(page + 1) })}>Next</Button></div></div>
        </>}
    </section>
  </div>;
}
