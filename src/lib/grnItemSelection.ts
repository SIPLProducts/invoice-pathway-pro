import type { SapApi } from "./sapApisStore";
import type { GrnPostHeader } from "./grnPostPayload";
import { grnRequestPreflight } from "./grnRequest";

export type GrnItemOkRow = { ok?: unknown };
export const GRN_NO_CHECKED_ROWS = "Check at least one Item OK row before posting.";

export function checkedGrnRowIndexes(rows: readonly GrnItemOkRow[]): number[] {
  return rows.flatMap((row, index) => row.ok === true ? [index] : []);
}

export function checkedGrnRows<T extends GrnItemOkRow>(rows: readonly T[]): T[] {
  return checkedGrnRowIndexes(rows).map((index) => rows[index]);
}

export function setAllGrnItemsChecked<T extends GrnItemOkRow>(rows: readonly T[], checked: boolean): T[] {
  return rows.map((row) => ({ ...row, ok: checked }));
}

export function grnCheckAllState(rows: readonly GrnItemOkRow[]): boolean | "indeterminate" {
  const checked = checkedGrnRowIndexes(rows).length;
  if (!checked) return false;
  return checked === rows.length ? true : "indeterminate";
}

/** Create GRN posts only Item OK rows; other GRN callers keep their existing row contracts. */
export function grnCheckedRequestPreflight(
  api: SapApi | null | undefined,
  date: string,
  rows: Record<string, string | boolean>[],
  header: GrnPostHeader = {},
) {
  const sourceIndexes = checkedGrnRowIndexes(rows);
  if (!sourceIndexes.length) return { issues: [GRN_NO_CHECKED_ROWS], fields: [], headers: [] };

  const result = grnRequestPreflight(api, date, sourceIndexes.map((index) => rows[index]), header);
  const remapLine = (message: string) => message.replace(/ — line (\d+)\./g, (match, line) => {
    const sourceIndex = sourceIndexes[Number(line) - 1];
    return sourceIndex === undefined ? match : ` — line ${sourceIndex + 1}.`;
  });
  return {
    ...result,
    fields: result.fields.map((issue) => ({ ...issue, row: sourceIndexes[issue.row] ?? issue.row })),
    issues: result.issues.map(remapLine),
  };
}
