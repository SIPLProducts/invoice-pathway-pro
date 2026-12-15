import { useMemo } from 'react';
import { Loader2, RefreshCw } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { DmrHeaderFields } from '@/components/DmrHeaderFields';
import { useGateApis } from '@/hooks/useGateApis';
import { useSapProxy } from '@/hooks/useSapProxy';
import { buildSchemaFromApi, mergeColumnsWithData, type SapApiSchema } from '@/lib/sapApiSchemas';
import { dmrCreateApi, dmrHeaderModel } from '@/lib/dmrHeader';
import { getPath } from '@/lib/getPath';
import { formatDateDisplay } from '@/lib/formatDate';
import { grnGateReadPath } from '@/lib/grnGateData';

type Row = Record<string, unknown>;
const emptySchema: SapApiSchema = { id: '', label: '', proxyPath: '', rowsPath: 'value', rowKey: '', columns: [] };
const text = (value: unknown) => value == null || value === '' ? '—' : typeof value === 'object' ? JSON.stringify(value) : String(value);

export function ApprovalReceiptViewDialog({ gateId, receiptType, onClose }: {
  gateId: string;
  receiptType: string;
  onClose: () => void;
}) {
  const { apis, selectedApi } = useGateApis();
  const schema = useMemo(() => selectedApi ? buildSchemaFromApi(selectedApi) : emptySchema, [selectedApi]);
  const readApi = useMemo(() => selectedApi ? { ...selectedApi, endpoint: grnGateReadPath(selectedApi, schema.childKey) } : null, [selectedApi, schema.childKey]);
  const proxy = useSapProxy<Row>(readApi, schema, true);
  const keyPath = selectedApi?.keyField ?? selectedApi?.rowKey ?? schema.rowKey;
  const row = proxy.rows.find(candidate => String(getPath(candidate, keyPath) ?? '').trim() === gateId.trim());
  const fields = dmrCreateApi(apis)?.requestHeaderFields ?? selectedApi?.requestHeaderFields ?? selectedApi?.responseHeaderFields ?? [];
  const model = useMemo(() => row ? dmrHeaderModel(fields, row, [], keyPath, schema.childKey) : null, [fields, row, keyPath, schema.childKey]);
  const returnedItems = row && schema.childKey ? getPath(row, schema.childKey) : undefined;
  const items: Row[] = Array.isArray(returnedItems) ? returnedItems.filter((item): item is Row => !!item && typeof item === 'object' && !Array.isArray(item)) : [];
  const columns = mergeColumnsWithData(schema.childColumns ?? [], items);

  return <Dialog open onOpenChange={open => { if (!open) onClose(); }}>
    <DialogContent className="flex max-h-[90dvh] w-[calc(100%-2rem)] max-w-6xl flex-col overflow-hidden">
      <DialogHeader className="shrink-0 pr-6">
        <DialogTitle className="break-words">{receiptType} — {gateId}</DialogTitle>
        <DialogDescription>Receipt details</DialogDescription>
      </DialogHeader>
      <div className="min-h-0 min-w-0 flex-1 overflow-y-auto">
        {!selectedApi ? <p role="alert" className="text-sm text-muted-foreground">No Get DMR API configured.</p>
          : !proxy.proxyConfigured ? <p role="alert" className="text-sm text-muted-foreground">Set the middleware URL in Connection &amp; Credentials to load receipt details.</p>
          : proxy.loading ? <p role="status" className="flex items-center gap-2 py-8 text-sm"><Loader2 aria-hidden="true" className="h-4 w-4 animate-spin" />Loading receipt…</p>
          : proxy.error ? <p role="alert" className="break-words text-sm text-destructive">{proxy.error.message}</p>
          : !row ? <p role="status" className="py-6 text-sm text-muted-foreground">Receipt {gateId} was not found in the current plant scope.</p>
          : <div className="min-w-0 space-y-6">
            <section aria-label="Receipt header" className="space-y-4">
              <h2 className="border-b pb-2 text-base font-semibold">Header</h2>
              {model && <DmrHeaderFields model={model} />}
            </section>
            <section aria-label="Receipt line items" className="min-w-0 space-y-3 border-t pt-4">
              <h2 className="text-base font-semibold">Line items ({items.length})</h2>
              {!items.length ? <p className="text-sm text-muted-foreground">No line items returned by SAP.</p> : <Table aria-label="Receipt line items">
                <TableHeader><TableRow>{columns.map(column => <TableHead key={column.path} className="whitespace-nowrap">{column.header}</TableHead>)}</TableRow></TableHeader>
                <TableBody>{items.map((item, index) => <TableRow key={index}>{columns.map(column => <TableCell key={column.path} className="whitespace-nowrap">
                  {column.format === 'date' ? formatDateDisplay(getPath(item, column.path)) : text(getPath(item, column.path))}
                </TableCell>)}</TableRow>)}</TableBody>
              </Table>}
            </section>
          </div>}
      </div>
      <DialogFooter className="shrink-0">
        <Button variant="outline" disabled={!selectedApi || proxy.loading} onClick={proxy.refresh}><RefreshCw aria-hidden="true" className="h-4 w-4" />{proxy.error ? 'Retry' : 'Refresh'}</Button>
        <Button variant="outline" onClick={onClose}>Close</Button>
      </DialogFooter>
    </DialogContent>
  </Dialog>;
}