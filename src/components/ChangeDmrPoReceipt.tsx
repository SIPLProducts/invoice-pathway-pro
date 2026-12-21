import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Loader2, Pencil } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { DmrHeaderFields } from './DmrHeaderFields';
import { EditableItemsTable } from './EditableItemsTable';
import { EditHeaderDialog } from './EditHeaderDialog';
import { MessageInfo } from './MessageInfo';
import { ReceiptTypeCorrection } from './ReceiptTypeCorrection';
import { useSapPoLookup } from '@/hooks/useSapPoLookup';
import { dmrHeaderModel } from '@/lib/dmrHeader';
import { getPath } from '@/lib/getPath';
import { mergeColumnsWithData, type SapApiSchema } from '@/lib/sapApiSchemas';
import type { SapApi, FieldDef } from '@/lib/sapApisStore';
import { receiptEditable } from '@/lib/receiptWorklist';
import { rowInScope, scopeKey, useUserScope } from '@/lib/userScope';
import { useWorkspaceEdits } from '@/lib/workspaceEdits';
import { replaceDmrPo, poWritableFields, unsupportedPoFields } from '@/lib/dmrPoReplacement';

type Row = Record<string, unknown>;
export function ChangeDmrPoReceipt({ row, schema, headerFields, keyPath, editable, updateApi, itemUpdateApi, refresh }: {
  row: Row; schema: SapApiSchema; headerFields: FieldDef[]; keyPath: string; editable: boolean;
  updateApi: SapApi | null; itemUpdateApi: SapApi | null; refresh: () => void;
}) {
  const scope = useUserScope();
  const po = useSapPoLookup();
  const [headerPatch, setHeaderPatch] = useState<Row>({});
  const [itemPatches, setItemPatches] = useState<Record<string, Row>>({});
  const [editing, setEditing] = useState(false);
  const [revision, setRevision] = useState(0);
  const [issues, setIssues] = useState<string[]>([]);
  const rawItems = schema.childKey ? getPath(row, schema.childKey) : [];
  const items = useMemo(() => Array.isArray(rawItems) ? rawItems as Row[] : [], [rawItems]);
  const baseModel = useMemo(() => dmrHeaderModel(headerFields, row, [], keyPath, schema.childKey), [headerFields, row, keyPath, schema.childKey]);
  const initialPo = String(baseModel.rows.flat().find(binding => binding.field.key === 'po_number')?.value ?? '');
  const [poNumber, setPoNumber] = useState(initialPo);
  const canLookup = editable && receiptEditable(row) && rowInScope(row, scope);
  const staged = useMemo(() => Object.fromEntries(items.map((item, index) => [index, itemPatches[String(getPath(item, 'item_no') ?? '')] ?? {}])), [items, itemPatches]);
  const shownRow = { ...row, ...headerPatch };
  const shownItems = items.map((item, index) => ({ ...item, ...staged[index] }));
  const model = dmrHeaderModel(headerFields, schema.childKey ? { ...shownRow, [schema.childKey]: shownItems } : shownRow, [], keyPath, schema.childKey);
  const viewSchema = { ...schema, childColumns: mergeColumnsWithData(schema.childColumns ?? [], shownItems) };
  const headerWrites = poWritableFields(updateApi?.requestHeaderFields ?? [], row, 'header');
  const itemWrites = Object.fromEntries(items.map((item, index) => [index, poWritableFields(itemUpdateApi?.requestItemFields ?? [], item, 'item').map(field => field.key)]));
  const unsupported = [...unsupportedPoFields(headerPatch, updateApi?.requestHeaderFields ?? [], row, 'header'),
    ...items.flatMap((item, index) => unsupportedPoFields(staged[index], itemUpdateApi?.requestItemFields ?? [], item, 'item'))];
  const blocked = unsupported.length > 0;
  const dirty = Object.keys(headerPatch).length > 0 || Object.values(itemPatches).some(patch => Object.keys(patch).length > 0);
  useWorkspaceEdits(dirty, po.loading);
  const workspace = scopeKey(scope);
  useEffect(() => () => po.reset(), [po.reset, workspace]);
  useEffect(() => {
    if (dirty) return;
    setPoNumber(initialPo);
  }, [initialPo, dirty]);
  useEffect(() => {
    if (!po.lines.length || !canLookup) return;
    if (!rowInScope({ _items: po.lines }, scope)) {
      setIssues(['The PO does not belong to the selected plant.']);
      po.reset();
      return;
    }
    const result = replaceDmrPo(row, items, po.lines, poNumber);
    // A receipt keeps its original SAP item identifiers, including across refreshes.
    const ids = items.map(item => String(getPath(item, 'item_no') ?? ''));
    if (ids.some(id => !id) || new Set(ids).size !== ids.length) result.issues.push('Receipt items have missing or duplicate SAP item IDs.');
    setIssues(result.issues);
    if (result.issues.length) return;
    setHeaderPatch(result.headerPatch);
    setItemPatches(Object.fromEntries(items.map((_item, index) => [ids[index], result.itemPatches[index] ?? {}])));
    setRevision(value => value + 1);
    // Apply only the completed lookup; source refreshes must not replay it.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [po.lines]);
  const lookup = () => {
    if (!canLookup || po.loading) return;
    setIssues([]);
    void po.lookup(poNumber);
  };
  const discard = () => {
    po.reset(); setHeaderPatch({}); setItemPatches({}); setIssues([]); setPoNumber(initialPo); setRevision(value => value + 1);
  };
  const poControl = <>
    <label htmlFor="change-dmr-po" className="block text-xs font-medium text-muted-foreground">PO / OBD Number</label>
    <div className="grid min-w-0 grid-cols-4 items-center gap-1">
      <Input id="change-dmr-po" aria-label="PO Number" value={poNumber} readOnly={!canLookup}
        className="col-span-3 h-9 min-w-0 text-sm" onChange={event => { po.reset(); setIssues([]); setPoNumber(event.target.value); }}
        onKeyDown={event => { if (event.key === 'Enter') { event.preventDefault(); lookup(); } }} />
      <Button type="button" size="sm" variant="outline" className="h-9 min-w-0 w-full px-0 text-[11px]" disabled={!canLookup || po.loading}
        onClick={lookup} aria-label="Enter">{po.loading ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : 'Enter'}</Button>
    </div>
    {po.loading && <p role="status" className="text-xs text-muted-foreground">Fetching PO details…</p>}
    {po.notFound && <p role="alert" className="text-xs text-destructive">PO Number not found</p>}
    {po.error && <p role="alert" className="text-xs text-destructive">{po.error}</p>}
  </>;
  return <>
    <Card>
      <CardHeader className="flex flex-row items-center justify-between space-y-0">
        <CardTitle className="text-base">Receipt {String(getPath(row, keyPath) ?? '—')}</CardTitle>
        {receiptEditable(row) ? <Button onClick={() => { if (canLookup) setEditing(true); }} disabled={!updateApi || !canLookup}>
          <Pencil className="h-4 w-4" /> Edit & Update in SAP
        </Button> : <span className="text-xs text-muted-foreground">Locked — posted in SAP</span>}
      </CardHeader>
      <CardContent className="space-y-3">
        <ReceiptTypeCorrection gateId={String(getPath(row, keyPath) ?? '')} editable={canLookup && !dirty} />
        {issues.length > 0 && <div role="alert" className="rounded-md border border-destructive/40 bg-destructive/10 p-3 text-sm">{issues.join(' ')}</div>}
        {dirty && <div className="flex flex-wrap items-center gap-2 rounded-md border bg-muted/40 p-3 text-sm">
          <p className="flex-1">PO values replaced — unsaved. Use Edit & Update in SAP for the header and Edit Items for line items.</p>
          <Button type="button" size="sm" variant="outline" onClick={discard}>Discard PO changes</Button>
        </div>}
        {blocked && <MessageInfo summary="PO changes cannot be saved with the current SAP settings.">Unsupported fields: {[...new Set(unsupported)].join(', ')}. Configure these writable fields in SAP Settings or discard the PO changes.</MessageInfo>}
        <DmrHeaderFields model={model} poControl={poControl} />
        {!updateApi && <p className="text-xs text-muted-foreground">No Update Header API configured in SAP Settings.</p>}
      </CardContent>
    </Card>
    {items.length > 0 && <Card>
      <CardHeader><CardTitle className="text-base">Line items</CardTitle></CardHeader>
      <CardContent>
        <EditableItemsTable key={revision} schema={viewSchema} parentRow={row} items={items}
          itemUpdateApi={editable ? itemUpdateApi ?? undefined : undefined} stagedChanges={staged} stagedWritableKeys={itemWrites} saveBlocked={blocked}
          onSaved={() => { setItemPatches({}); po.reset(); refresh(); }} />
        {!itemUpdateApi && <p className="mt-2 text-xs text-muted-foreground">No "Update Multiple DMR Line Items" API configured — set one in <Link to="/sap/settings" className="font-semibold text-primary hover:underline">SAP Settings</Link> to edit line items.</p>}
      </CardContent>
    </Card>}
    {editable && editing && updateApi && <EditHeaderDialog api={updateApi} row={row} headerFields={headerFields}
      initialChanges={headerPatch} extraUpdateFields={headerWrites} saveBlocked={blocked} onClose={() => setEditing(false)}
      onSaved={() => { setHeaderPatch({}); po.reset(); refresh(); }} />}
  </>;
}
