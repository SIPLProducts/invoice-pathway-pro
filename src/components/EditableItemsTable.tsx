import { useWorkspaceEdits } from '@/lib/workspaceEdits';
import { getUserScope, rowInScope } from '@/lib/userScope';
import { recordReceiptEvent } from "@/lib/receiptHistory";
import { receiptEditable } from "@/lib/receiptWorklist";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { alertError, alertSuccess, confirmAction } from "@/lib/alerts";
import { Input } from "@/components/ui/input";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import type { ColumnDef, SapApiSchema } from "@/lib/sapApiSchemas";
import type { SapApi } from "@/lib/sapApisStore";
import { useSapItemsBatch } from "@/hooks/useSapItemsBatch";
import { buildItemsBatchBody } from "@/lib/itemsBatch";
import { Pencil, Save, X, Loader2 } from "lucide-react";
import { cn } from "@/lib/utils";
import { getPath, resolveKey } from "@/lib/getPath";
import { normalizeForCompare } from "@/lib/changedPayload";
import { isEditableItemField } from "@/lib/itemEditable";
import { QuantityInput } from "@/components/ui/quantity-input";
import { isQuantityField, isValidQuantity } from "@/lib/quantity";

interface Props {
  schema: SapApiSchema;
  parentRow: Record<string, unknown>;
  items: Record<string, unknown>[];
  itemUpdateApi?: SapApi;
  previewChanges?: Record<number, Record<string, unknown>>;
  stagedChanges?: Record<number, Record<string, unknown>>;
  stagedWritableKeys?: Record<number, string[]>;
  saveBlocked?: boolean;
  freezeHeader?: boolean;
  onEditingChange?: (editing: boolean) => void;
  coordinated?: { onChange: (changes: Record<number, Record<string, unknown>>) => void };
  onSaved?: (updated: Record<string, unknown>, idx: number) => void;
}

function formatCell(value: unknown, col: ColumnDef): string {
  if (value === null || value === undefined || value === "") return "—";
  switch (col.format) {
    case "number":
      return typeof value === "number" ? value.toLocaleString() : String(value);
    default:
      return String(value);
  }
}

function effectiveType(col: ColumnDef, liveValue: unknown): ColumnDef["format"] {
  if (typeof liveValue === "number") return "number";
  return col.format ?? "text";
}

function toInputValue(v: unknown): string {
  if (v === null || v === undefined) return "";
  return String(v);
}

const KEY_COLS = new Set(["gate_id", "item_no"]);
// Server-managed; not user-editable.
const READONLY_COLS = new Set(["lastchangedat", "createdat", "lastchangedby", "createdby", "gateid", "itemno"]);
const nk = (p: string) => p.replace(/_/g, "").toLowerCase();
const isReadOnlyCol = (p: string) => READONLY_COLS.has(nk(p)) || !isEditableItemField(p);

/** PATCH body with only the item fields the user changed, under SAP's own names. Keys never included. */
export function buildChangedItemPayload(
  cols: ColumnDef[],
  initial: Record<string, string>,
  draft: Record<string, string>,
  row: Record<string, unknown>,
  extraWritableKeys: string[] = [],
): Record<string, unknown> {
  const body: Record<string, unknown> = {};
  for (const c of cols) {
    if (READONLY_COLS.has(nk(c.path))) continue;
    if (isReadOnlyCol(c.path) && !extraWritableKeys.includes(resolveKey(row, c.path))) continue;
    const after = draft[c.path];
    if (after === undefined) continue;
    const live = getPath(row, c.path);
    const t = (typeof live === "number" ? "number" : "string") as Parameters<typeof normalizeForCompare>[1];
    if (normalizeForCompare(initial[c.path] ?? "", t) === normalizeForCompare(after, t)) continue;
    body[resolveKey(row, c.path)] = t === "number" && after !== "" ? Number(after) : after;
  }
  return body;
}

export function EditableItemsTable({
  schema,
  parentRow,
  items,
  itemUpdateApi,
  onSaved,
  previewChanges, stagedChanges, stagedWritableKeys, saveBlocked = false, freezeHeader = false, coordinated, onEditingChange,
}: Props) {
  const cols = schema.childColumns ?? [];
  const { submit, loading, proxyConfigured } = useSapItemsBatch(itemUpdateApi);
  const canEdit = Boolean(itemUpdateApi && proxyConfigured && receiptEditable(parentRow));

  const [editing, setEditing] = useState(false);
  const [initial, setInitial] = useState<Record<string, string>[]>([]);
  const [drafts, setDrafts] = useState<Record<string, string>[]>([]);
  const [entryChanges, setEntryChanges] = useState<Record<number, Record<string, unknown>>>({});
  const [attempted, setAttempted] = useState(false);

  const toDraft = (row: Record<string, unknown>) => {
    const d: Record<string, string> = {};
    cols.forEach((c) => { d[c.path] = toInputValue(getPath(row, c.path)); });
    return d;
  };

  const startEdit = () => {
    if (!canEdit) return;
    setEntryChanges(stagedChanges ?? {});
    const d = items.map(toDraft);
    setInitial(d);
    setDrafts(items.map((row, idx) => toDraft({ ...row, ...stagedChanges?.[idx] })));
    setEditing(true); onEditingChange?.(true);
    setAttempted(false);
  };
  const cancel = () => { if (coordinated) coordinated.onChange(entryChanges); setEditing(false); onEditingChange?.(false); setDrafts([]); setInitial([]); setAttempted(false); };

  const updateDraft = (idx: number, path: string, value: string) => {
    if (coordinated && saveBlocked) return;
    if (coordinated) {
      const draft = toDraft({ ...items[idx], ...stagedChanges?.[idx] });
      const patch = buildChangedItemPayload(cols, toDraft(items[idx]), { ...draft, [path]: value }, items[idx], stagedWritableKeys?.[idx]);
      coordinated.onChange({ ...stagedChanges, [idx]: patch });
    } else setDrafts(current => current.map((draft, i) => i === idx ? { ...draft, [path]: value } : draft));
  };
  const shownDrafts = coordinated ? items.map((row, idx) => toDraft({ ...row, ...stagedChanges?.[idx] })) : drafts;
  const changes: Record<number, Record<string, unknown>> = {};
  if (editing) {
    items.forEach((row, idx) => {
      const body = buildChangedItemPayload(cols, initial[idx] ?? {}, shownDrafts[idx] ?? {}, row, stagedWritableKeys?.[idx]);
      if (Object.keys(body).length) changes[idx] = body;
    });
  }
  const changedCount = Object.keys(changes).length;
  useWorkspaceEdits(changedCount > 0, loading);

  const isCellChanged = (idx: number, path: string) =>
    (editing || coordinated) && toInputValue(getPath(items[idx], path)) !== toInputValue(getPath({ ...items[idx], ...stagedChanges?.[idx] }, path)) || editing && !coordinated && (initial[idx]?.[path] ?? "") !== (drafts[idx]?.[path] ?? "");

  const onSaveAll = async () => {
    if (!canEdit || saveBlocked || coordinated) return;
    if (!rowInScope(parentRow, getUserScope())) { await alertError("Selected plant required", "This DMR is outside the selected plant."); return; }
    setAttempted(true);
    const invalidQuantity = items.some((_row, idx) => cols.some((c) =>
      isQuantityField(c.path) && !isReadOnlyCol(c.path) && !isValidQuantity(shownDrafts[idx]?.[c.path]),
    ));
    if (invalidQuantity) {
      await alertError("Invalid quantity", "Enter a valid quantity of 0 or more before saving.");
      const first = document.querySelector<HTMLInputElement>('[data-item-quantity-invalid="true"]');
      first?.scrollIntoView({ block: "center", inline: "center" });
      first?.focus();
      return;
    }
    const gateId = String(getPath(parentRow, "gate_id") ?? getPath(items[0] ?? {}, "gate_id") ?? "").trim();
    const body = buildItemsBatchBody(gateId, items.map((item, idx) => ({ ...item, ...stagedChanges?.[idx] })), changes);
    if (!gateId || body.items.length === 0) {
      void alertError("Nothing to save", gateId ? "No line item was changed." : "Gate ID missing.");
      return;
    }
    const ok = await confirmAction(
      "Save line items to SAP?",
      [{ label: "Gate ID", value: gateId }, { label: "Items to Update", value: body.items.map((i) => i.item_no).join(", ") }],
      "Yes, save",
    );
    if (!ok) return;
    const result = await submit(body);
    if (!result.ok) {
      void alertError("Update failed", result.error);
      return;
    }
    await recordReceiptEvent(gateId, "items_updated", { lines: body.items.map(i => i.item_no), fields: Object.values(changes).map(patch => Object.keys(patch)) });
    void alertSuccess("Items updated", [{ label: "Gate ID", value: gateId }, { label: "Updated Items", value: body.items.map((i) => i.item_no).join(", ") }]);
    body.items.forEach(({ item_no: _n, ...patch }, k) => {
      const idx = Number(Object.keys(changes)[k]);
      onSaved?.({ ...items[idx], ...patch }, idx);
    });
    cancel();
  };

  return (
    <div className="flex min-h-0 min-w-0 max-w-full flex-col gap-2">
      {itemUpdateApi && receiptEditable(parentRow) && (
        <div className="flex shrink-0 flex-wrap items-center justify-end gap-2">
          {editing ? (
            <>
              <span className="mr-auto text-xs text-muted-foreground">
                {changedCount} item{changedCount === 1 ? "" : "s"} changed
              </span>
              <Button variant="outline" size="sm" className="h-7 gap-1.5 text-xs" disabled={loading} onClick={cancel}>
                <X className="h-3 w-3" /> Cancel
              </Button>
              {!coordinated && <Button variant="success" size="sm" className="h-7 gap-1.5 text-xs" disabled={saveBlocked || loading || changedCount === 0} onClick={onSaveAll}>
                {loading ? <Loader2 className="h-3 w-3 animate-spin" /> : <Save className="h-3 w-3" />}
                Save All to SAP
              </Button>}
              {coordinated && <span className="text-xs text-muted-foreground">Use header Save to SAP to save both sections.</span>}
            </>
          ) : (
            <Button
              variant="outline"
              size="sm"
              className="h-7 gap-1.5 text-xs"
              disabled={!canEdit || items.length === 0}
              onClick={startEdit}
              title={canEdit ? "Edit line items" : "Update Multiple DMR Line Items API not configured"}
            >
              <Pencil className="h-3 w-3" /> Edit Items
            </Button>
          )}
        </div>
      )}
      <div className="min-h-0 min-w-0 max-w-full overflow-auto rounded border bg-background">
        <Table containerClassName={freezeHeader ? "max-h-[min(60dvh,42rem)]" : undefined}>
          <TableHeader className={freezeHeader ? "sticky top-0 z-10 bg-background" : undefined}>
            <TableRow className="bg-muted/40">
              {cols.map((c) => (
                <TableHead
                  key={c.path}
                  className={cn("whitespace-nowrap text-[10px] uppercase", c.align === "right" && "text-right")}
                >
                  {c.header}
                </TableHead>
              ))}
            </TableRow>
          </TableHeader>
          <TableBody>
            {items.map((child, idx) => (
              <TableRow key={idx} aria-label={Object.keys(stagedChanges?.[idx] ?? {}).length ? `Item ${getPath(child, 'item_no') ?? idx + 1} — unsaved changes` : undefined} className={cn((changes[idx] || Object.keys(stagedChanges?.[idx] ?? {}).length) && "bg-primary/5")}>
                {cols.map((c) => {
                  const liveVal = getPath({ ...child, ...previewChanges?.[idx], ...stagedChanges?.[idx] }, c.path);
                  const t = effectiveType(c, liveVal);
                  const isKey = KEY_COLS.has(c.path) || ["gateid", "itemno", "poitem", "ponumber"].includes(nk(c.path));
                  const isReadOnly = isReadOnlyCol(c.path);
                  if (editing && !isKey && !isReadOnly) {
                    if (isQuantityField(c.path)) {
                      const invalid = !isValidQuantity(shownDrafts[idx]?.[c.path]);
                      return <TableCell key={c.path} className="whitespace-nowrap p-1">
                        <QuantityInput
                          disabled={Boolean(coordinated && saveBlocked)}
                          aria-label={`${c.header} item ${getPath(child, "item_no") ?? idx + 1}`}
                          aria-invalid={attempted && invalid}
                          data-item-quantity-invalid={invalid || undefined}
                          value={shownDrafts[idx]?.[c.path] ?? ""}
                          onValueChange={(value) => updateDraft(idx, c.path, value)}
                          className={cn("h-8 min-w-24 text-xs", c.align === "right" && "text-right")}
                        />
                      </TableCell>;
                    }
                    return (
                      <TableCell key={c.path} className="whitespace-nowrap p-1">
                        <Input
                          disabled={Boolean(coordinated && saveBlocked)}
                          type={t === "number" ? "number" : t === "date" ? "date" : t === "time" ? "time" : "text"}
                          step={t === "number" ? "any" : undefined}
                          value={shownDrafts[idx]?.[c.path] ?? ""}
                          onChange={(e) => updateDraft(idx, c.path, e.target.value)}
                          className={cn(
                            "h-8 min-w-24 text-xs",
                            c.align === "right" && "text-right",
                            isCellChanged(idx, c.path) && (coordinated ? "bg-primary/10" : "border-amber-400 bg-amber-50"),
                          )}
                        />
                      </TableCell>
                    );
                  }
                  return (
                    <TableCell
                      key={c.path}
                      className={cn(
                        "whitespace-nowrap text-xs",
                        c.align === "right" && "text-right font-mono",
                        editing && "text-muted-foreground",
                        isCellChanged(idx, c.path) && "bg-primary/10 font-semibold",
                      )}
                    >
                      {formatCell(liveVal, c)}
                      {Object.prototype.hasOwnProperty.call(previewChanges?.[idx] ?? {}, resolveKey(child, c.path)) && <span className="ml-1 text-[10px] text-muted-foreground">{" "}(preview only)</span>}
                    </TableCell>
                  );
                })}
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>
    </div>
  );
}

export default EditableItemsTable;
