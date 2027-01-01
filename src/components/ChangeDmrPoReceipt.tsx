import { useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { Loader2, Pencil } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Input } from '@/components/ui/input';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { DmrHeaderFields } from './DmrHeaderFields';
import { EditableItemsTable } from './EditableItemsTable';
import { useSapUpdate } from '@/hooks/useSapUpdate';
import { useSapItemsBatch } from '@/hooks/useSapItemsBatch';
import { dmrWritableHeaderFields } from '@/lib/dmrEntryForm';
import { buildChangedPayload } from '@/lib/changedPayload';
import { dmrCombinedTarget, buildDmrCombinedBody } from '@/lib/dmrCombinedSave';
import { alertError, alertSuccess } from '@/lib/alerts';
import { recordReceiptEvent } from '@/lib/receiptHistory';
import { MessageInfo } from './MessageInfo';
import { ReceiptTypeCorrection } from './ReceiptTypeCorrection';
import { useSapPoLookup } from '@/hooks/useSapPoLookup';
import { missingSavedInvoiceTotal, invoiceCharges, invoiceFinalAmount, invoiceNumber } from '@/lib/invoiceTotals';
import { dmrHeaderModel } from '@/lib/dmrHeader';
import { getPath, resolveKey } from '@/lib/getPath';
import { mergeColumnsWithData, type SapApiSchema } from '@/lib/sapApiSchemas';
import type { SapApi, FieldDef } from '@/lib/sapApisStore';
import { receiptEditable } from '@/lib/receiptWorklist';
import { rowInScope, scopeKey, useUserScope } from '@/lib/userScope';
import { useWorkspaceEdits } from '@/lib/workspaceEdits';
import { replaceDmrPo, poWritableFields, poChanged, poFieldName, splitPoItemRefresh, matchingPoLine, mergePoDraft } from '@/lib/dmrPoReplacement';

type Row = Record<string, unknown>;
export function ChangeDmrPoReceipt({ row, schema, headerFields, keyPath, editable, updateApi, itemUpdateApi, refresh }: {
  row: Row; schema: SapApiSchema; headerFields: FieldDef[]; keyPath: string; editable: boolean;
  updateApi: SapApi | null; itemUpdateApi: SapApi | null; refresh: () => void;
}) {
  const scope = useUserScope();
  const po = useSapPoLookup();
  const headerSave = useSapUpdate(updateApi);
  const batchSave = useSapItemsBatch(itemUpdateApi);
  const busy = batchSave.loading || headerSave.loading;
  const saving = useRef(false);
  const [headerPatch, setHeaderPatch] = useState<Row>({});
  const [itemPreview, setItemPreview] = useState<Record<string, Row>>({});
  const [itemPatches, setItemPatches] = useState<Record<string, Row>>({});
  const [verifiedPo, setVerifiedPo] = useState<string | null>(null);
  const [itemEditing, setItemEditing] = useState(false);
  const [editing, setEditing] = useState(false);
  const [revision, setRevision] = useState(0);
  const [mappingPending, setMappingPending] = useState(false);
  const [lineMapping, setLineMapping] = useState<Record<number, number>>({});
  const [issues, setIssues] = useState<string[]>([]);
  const rawItems = schema.childKey ? getPath(row, schema.childKey) : [];
  const items = useMemo(() => Array.isArray(rawItems) ? rawItems as Row[] : [], [rawItems]);
  const baseModel = useMemo(() => dmrHeaderModel(headerFields, row, [], keyPath, schema.childKey), [headerFields, row, keyPath, schema.childKey]);
  const initialPo = String(baseModel.rows.flat().find(binding => binding.field.key === 'po_number')?.value ?? '');
  const [poNumber, setPoNumber] = useState(initialPo);
  const canEdit = editable && receiptEditable(row) && rowInScope(row, scope);
  const canLookup = canEdit && editing && !busy;
  const staged = useMemo(() => Object.fromEntries(items.map((item, index) => [index, Object.fromEntries(Object.entries(itemPatches[String(getPath(item, 'item_no') ?? '')] ?? {}).filter(([key, value]) => poChanged(item[key], value)))])), [items, itemPatches]);
  const shownRow = { ...row, ...headerPatch };
  const previewByIndex = Object.fromEntries(items.map((item, index) => [index, itemPreview[String(getPath(item, 'item_no') ?? '')] ?? {}]));
  const shownItems = items.map((item, index) => ({ ...item, ...previewByIndex[index], ...staged[index] }));
  const writeFields = dmrWritableHeaderFields(updateApi?.requestHeaderFields ?? [], /GateHeader/.test(updateApi?.endpoint ?? ''));
  const model = dmrHeaderModel(headerFields, row, writeFields, keyPath, schema.childKey);
  const totalWritable = Boolean(model.totalKey && model.totalAmountKey && [model.totalKey, model.totalAmountKey].every(key => model.editableFields.some(field => field.key === key)));
  const totalRecovery = missingSavedInvoiceTotal(row, items);
  const changeHeader = (key: string, value: string | number) => setHeaderPatch(current => {
    const next = { ...current, [key]: value };
    const base = invoiceNumber(model.totalKey ? ({ ...row, ...next })[model.totalKey] : undefined);
    if (totalWritable && model.totalAmountKey && base !== undefined && (key === model.totalKey || /^(sgst|sgstamount|cgst|cgstamount|igst|igstamount|freight|freightcharges|othercharges)$/.test(key.toLowerCase().replace(/_/g, '')))) next[model.totalAmountKey] = invoiceFinalAmount(base, invoiceCharges({ ...row, ...next }));
    return next;
  });
  const initial = Object.fromEntries(model.editableFields.map(field => [field.key, String(row[field.key] ?? '')]));
  const values = { ...initial, ...Object.fromEntries(Object.entries(headerPatch).map(([key, value]) => [key, String(value ?? '')])) };
  const headerChanges = buildChangedPayload(model.editableFields, initial, values, row, { keyFields: [keyPath, 'gate_id'] });
  const hasItemWrites = Object.values(staged).some(patch => Object.keys(patch).length);
  const combined = hasItemWrites && Object.keys(headerChanges).length > 0;
  const target = combined ? dmrCombinedTarget(updateApi, itemUpdateApi) : { error: hasItemWrites ? (!itemUpdateApi || !batchSave.proxyConfigured ? 'Configure the line-item batch update.' : null) : (!headerSave.updateConfigured || !headerSave.proxyConfigured ? 'Configure the header update connection and endpoint.' : null), headers: {} };
  const viewSchema = { ...schema, childColumns: mergeColumnsWithData(schema.childColumns ?? [], shownItems) };
  const itemWrites = Object.fromEntries(items.map((item, index) => [index, poWritableFields(itemUpdateApi?.requestItemFields ?? [], item, 'item').map(field => field.key)]));
  const unsupported = [...Object.keys(headerPatch).filter(key => !model.editableFields.some(field => field.key === key)),
    ...items.flatMap((item, index) => Object.keys(staged[index]).filter(key => !itemWrites[index].includes(key) && (poFieldName(key) === 'openquantity' || !(itemUpdateApi?.requestItemFields ?? []).some(field => field.sendToSap !== false && resolveKey(item, field.key) === key))))];
  const blocked = mappingPending || issues.length > 0 || unsupported.length > 0 || Boolean(target.error);
  const dirty = Object.keys(headerChanges).length > 0 || Object.values(staged).some(patch => Object.keys(patch).length > 0);
  useWorkspaceEdits(dirty || Object.values(itemPreview).some(patch => Object.keys(patch).length), po.loading || busy);
  const workspace = scopeKey(scope);
  useEffect(() => () => po.reset(), [po.reset, workspace]);
  useEffect(() => {
    if (dirty || editing) return;
    setPoNumber(initialPo);
  }, [initialPo, dirty, editing]);
  const applyPo = (mapping: Record<number, number> = {}) => {
    if (!po.lines.length || !canLookup) return;
    if (!rowInScope({ _items: po.lines }, scope)) {
      setIssues(['The PO does not belong to the selected plant.']);
      po.reset();
      return;
    }
    const result = replaceDmrPo(row, items, po.lines, poNumber, mapping);
    // A receipt keeps its original SAP item identifiers, including across refreshes.
    const ids = items.map(item => String(getPath(item, 'item_no') ?? ''));
    if (ids.some(id => !id) || new Set(ids).size !== ids.length) result.issues.push('Receipt items have missing or duplicate SAP item IDs.');
    setIssues(result.issues);
    if (result.issues.length) return;
    setHeaderPatch(current => mergePoDraft(current, result.headerPatch, 'header'));
    const split = items.map((item, index) => splitPoItemRefresh(result.itemPatches[index] ?? {}, itemUpdateApi?.requestItemFields ?? [], item));
    setItemPatches(current => Object.fromEntries(items.map((_item, index) => [ids[index], mergePoDraft(current[ids[index]] ?? {}, split[index].write, 'item')])));
    setItemPreview(current => Object.fromEntries(items.map((_item, index) => [ids[index], split[index].preview])));
    setMappingPending(false);
    setVerifiedPo(poNumber.trim());
    setItemEditing(false);
    setRevision(value => value + 1);
  };
  useEffect(() => {
    applyPo();
    // Apply only the completed lookup; source refreshes must not replay it.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [po.lines]);
  const lookup = () => {
    if (!canLookup || po.loading) return;
    setIssues([]); setLineMapping({}); setMappingPending(false); setVerifiedPo(null);
    void po.lookup(poNumber);
  };
  const discard = () => {
    setEditing(false); setItemEditing(false); setVerifiedPo(null);
    po.reset(); setLineMapping({}); setMappingPending(false); setHeaderPatch({}); setItemPatches({}); setItemPreview({}); setIssues([]); setPoNumber(initialPo); setRevision(value => value + 1);
  };
  const save = async () => {
    if (!canEdit || blocked || po.loading || saving.current || !dirty) return;
    saving.current = true;
    try {
      if ((poNumber.trim() !== initialPo.trim() && verifiedPo !== poNumber.trim()) || (verifiedPo !== null && verifiedPo !== poNumber.trim())) throw new Error('Press Enter to fetch and verify the changed PO before saving.');
      if (!rowInScope(shownRow, scope)) throw new Error('This DMR is outside the selected plant.');
      const invalid = model.editableFields.find(field => headerPatch[field.key] !== undefined && ((field.required && !values[field.key]?.trim()) || (field.type === 'number' && !Number.isFinite(Number(values[field.key])))));
      if (invalid) throw new Error(`Enter a valid ${invalid.label}.`);
      if (model.totalKey && headerPatch[model.totalKey] !== undefined && invoiceNumber(headerPatch[model.totalKey]) === undefined) throw new Error('Enter a valid Total Invoice Value of 0 or more.');
      const body = buildDmrCombinedBody(String(getPath(row, keyPath) ?? ''), headerChanges, items, staged);
      if (!body.items.length && !Object.keys(body.header).length) return;
      const result = body.items.length ? await batchSave.submit(body, combined ? target.headers : undefined) : await headerSave.submit(row, body.header, { headerFields: model.editableFields });
      if (!result.ok) { await alertError('Update failed', result.error); return; }
      discard(); refresh();
      // Bookkeeping must never turn a successful SAP update into a retryable save.
      void recordReceiptEvent(body.gateId, 'header_updated', { fields: Object.keys(body.header), lines: body.items.map(item => item.item_no) }).catch(() => undefined);
      void alertSuccess('DMR updated', [{ label: 'DR ID', value: body.gateId }]);
    } catch (error) { void alertError('Cannot save DMR', error instanceof Error ? error.message : String(error)); }
    finally { saving.current = false; }
  };
  const poControl = <>
    <label htmlFor="change-dmr-po" className="block text-xs font-medium text-muted-foreground">PO / OBD Number</label>
    <div className="flex min-w-0 items-center gap-1">
      <Input id="change-dmr-po" aria-label="PO Number" value={poNumber} readOnly={!canLookup} disabled={busy}
        className="h-9 min-w-0 flex-1 text-sm" onChange={event => { po.reset(); setLineMapping({}); setMappingPending(false); setVerifiedPo(null); setIssues([]); setPoNumber(event.target.value); const key = model.rows.flat().find(binding => binding.field.key === 'po_number')?.sourceKey; if (key) setHeaderPatch(current => ({ ...current, [key]: event.target.value })); }}
        onKeyDown={event => { if (event.key === 'Enter') { event.preventDefault(); lookup(); } }} />
      <Button type="button" size="sm" variant="outline" className="h-9 shrink-0 min-w-[56px] px-2 text-xs" disabled={!canLookup || po.loading}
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
        {receiptEditable(row) ? <Button onClick={() => { if (canEdit) { setEditing(true); setRevision(value => value + 1); } }} disabled={!updateApi || !canEdit || editing || itemEditing}>
          <Pencil className="h-4 w-4" /> Edit & Update in SAP
        </Button> : <span className="text-xs text-muted-foreground">Locked — posted in SAP</span>}
      </CardHeader>
      <CardContent className="space-y-3">
        <ReceiptTypeCorrection gateId={String(getPath(row, keyPath) ?? '')} editable={canEdit && !dirty && !editing} />
        {issues.length > 0 && <div role="alert" className="rounded-md border border-destructive/40 bg-destructive/10 p-3 text-sm">{issues.join(' ')}</div>}
        {editing && po.lines.length > 0 && <section aria-label="New PO line replacement" className="space-y-3 rounded-md border p-3">
          <h3 className="text-sm font-semibold">New PO lines — review replacement</h3>
          <p className="text-xs text-muted-foreground">Choose the new PO line for each receipt item when its reference differs. Receipt quantities and IDs stay unchanged. Extra PO lines are shown for review, not added to SAP.</p>
          <div className="max-h-64 overflow-auto"><table className="w-full text-left text-xs"><thead><tr><th className="p-2">PO line</th><th className="p-2">Returned details</th></tr></thead><tbody>{po.lines.map((line, index) => <tr key={index}><td className="p-2">{index + 1}</td><td className="break-words p-2">{Object.entries(line).map(([key, value]) => `${key}: ${value == null ? '—' : typeof value === 'object' ? JSON.stringify(value) : String(value)}`).join(' · ')}</td></tr>)}</tbody></table></div>
          {items.map((item, index) => { const selected = lineMapping[index] ?? matchingPoLine(item, po.lines); return <div key={index} className="space-y-1"><label className="text-xs">Receipt item {String(getPath(item, 'item_no') ?? index + 1)}</label><Select value={selected === undefined ? '' : String(selected)} disabled={busy || po.loading} onValueChange={value => { setMappingPending(true); setLineMapping(current => ({ ...current, [index]: Number(value) })); }}><SelectTrigger aria-label={`Replacement PO line for item ${String(getPath(item, 'item_no') ?? index + 1)}`}><SelectValue placeholder="Choose the replacement PO line" /></SelectTrigger><SelectContent>{po.lines.map((line, lineIndex) => <SelectItem key={lineIndex} value={String(lineIndex)}>PO line {lineIndex + 1} — {Object.entries(line).filter(([key]) => ['poitem','material','materialdesc','serviceline'].includes(poFieldName(key))).map(([, value]) => String(value ?? '—')).join(' · ')}</SelectItem>)}</SelectContent></Select></div>; })}
          {mappingPending && <p role="status" className="text-xs text-muted-foreground">Apply the selected PO replacement before saving.</p>}
          <Button type="button" variant="outline" disabled={busy || po.loading} onClick={() => applyPo(lineMapping)}>Apply PO replacement</Button>
        </section>}
        {editing && <div className="flex flex-wrap items-center gap-2 rounded-md border bg-muted/40 p-3 text-sm">
          <p role="status" className="w-full sm:w-auto sm:flex-1">{Object.keys(headerChanges).length} header fields and {Object.values(staged).filter(patch => Object.keys(patch).length).length} items changed — unsaved.</p>
          <Button type="button" variant="outline" disabled={busy} onClick={discard}>Cancel header edit</Button>
          <Button type="button" variant="success" disabled={blocked || !dirty || po.loading || busy} onClick={save}>{busy ? 'Saving…' : 'Save to SAP'}</Button>
        </div>}
        {blocked && !mappingPending && !issues.length && editing && <MessageInfo summary="PO changes cannot be saved with the current SAP settings.">{target.error ?? `Unsupported fields: ${[...new Set(unsupported)].join(', ')}. Configure these writable fields in SAP Settings or cancel the edit.`}</MessageInfo>}
        {Object.values(itemPreview).some(patch => Object.keys(patch).length) && <p role="status" className="rounded-md border bg-muted/40 p-3 text-sm">Open Qty refreshed for preview only — it is not included in Save to SAP. After saving, the table reloads the values stored in SAP.</p>}
        <DmrHeaderFields model={model} values={editing ? values : undefined} onChange={editing && canEdit && !busy ? changeHeader : undefined}
          totalRecovery={editing && canEdit && !busy && totalRecovery && totalWritable ? { eligible: true, value: model.totalKey && headerPatch[model.totalKey] !== undefined ? invoiceNumber(headerPatch[model.totalKey]) : undefined, onCommit: value => { if (model.totalKey) changeHeader(model.totalKey, value); } } : undefined} poControl={editing ? poControl : undefined} />
        {editing && canEdit && totalRecovery && !totalWritable && <p role="status" className="text-xs text-muted-foreground">To add the missing invoice total, configure writable Total Invoice Value and Total Amount fields in the Update Header API.</p>}
        {!updateApi && <p className="text-xs text-muted-foreground">No Update Header API configured in SAP Settings.</p>}
      </CardContent>
    </Card>
    {items.length > 0 && <Card>
      <CardHeader><CardTitle className="text-base">Line items</CardTitle></CardHeader>
      <CardContent>
        <EditableItemsTable key={revision} schema={viewSchema} parentRow={row} items={items} freezeHeader
          itemUpdateApi={editable ? itemUpdateApi ?? undefined : undefined} previewChanges={previewByIndex} stagedChanges={staged} stagedWritableKeys={itemWrites} saveBlocked={editing ? blocked || busy : false} onEditingChange={setItemEditing}
          coordinated={editing ? { onChange: (changes) => setItemPatches(Object.fromEntries(items.map((item, index) => [String(getPath(item, 'item_no') ?? ''), changes[index] ?? {}]))) } : undefined}
          onSaved={() => { setItemPatches({}); po.reset(); refresh(); }} />
        {!itemUpdateApi && <p className="mt-2 text-xs text-muted-foreground">No "Update Multiple DMR Line Items" API configured — set one in <Link to="/sap/settings" className="font-semibold text-primary hover:underline">SAP Settings</Link> to edit line items.</p>}
      </CardContent>
    </Card>}
  </>;
}
