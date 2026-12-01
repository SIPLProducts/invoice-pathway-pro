# All DMR display and Service Entry Sheets Create button

## What changes

1. **Status becomes the first column** in the All DMR table. Gate ID, Plant, Date, Vendor and every other column keep their current relative order, just shifted right.
2. **Every date shows as dd-mm-yyyy** — for example SAP's `2026-10-12` appears as `12-10-2026`. Times such as `10:30:00` stay untouched, and blanks still show `—`.
3. **Excel and PDF exports follow the same format** so the downloaded sheet matches what is on screen.
4. **Make the Service Entry Sheets Create button clearly readable** against its coloured heading, with a distinct soft radiant mint-green surface, strong label/icon contrast and the existing left-to-right hover fill. Check both the list's Create button and the form's Create button without changing what either does.

Nothing else moves: search, pagination, row colours by status, the status badge, selection for PDF, and the Edit / Items actions all work exactly as now. No SAP data is changed — this is display only.

## How it behaves

```text
Before:  (o) Gate ID | Plant | Date        | ... | Status     | Remarks
After:   (o) Status  | Gate ID | Plant | Date       | ... | Remarks
                        badge             12-10-2026
```

- The small select box used for "Select one DMR for PDF" stays in the far-left control column; Status is the first *data* column. Say the word if you want Status literally first, left of the select box.
- A value SAP returns that is not a recognisable date is shown exactly as SAP sent it — never rewritten.
- Date fields that arrive empty (Invoice Date, LR Date, E-Way Bill Date, Received Date) keep showing `—`.

## Technical details

- Record the All DMR display task and SES Create-button task in `roadmap.md` after approval; plan mode permits editing only this plan.
- `src/components/ses/SesList.tsx` currently places a `secondary` Create button inside the gradient title strip. Give this action a scoped semantic treatment with an opaque resting surface, readable foreground and sufficient separation from that strip; reuse the shared fill animation and keep its existing click handler.
- Check the `success` Create button in `src/components/ses/SesForm.tsx` as well; change its presentation only if verification shows the label needs improvement. Do not alter shared button colours across unrelated screens.

- `src/lib/sapApiSchemas.ts` — new pure helper `moveColumnFirst(columns, path)` that relocates the GateStatus column to the front, matching the configured path and its PascalCase/underscore variants (`gate_status`, `GateStatus`), and returns the array unchanged when no status column exists.
- `src/pages/SapGateEntries.tsx` — apply that helper inside the existing `selectedSchema` memo, so the reorder is scoped to All DMR. `buildSchemaFromApi` is shared with Create GRN and Update DMR, so it is left alone and those screens keep their configured order.
- `src/lib/formatDate.ts` (new) — `formatDateDisplay(value)`:
  - `YYYY-MM-DD` and `YYYY-MM-DDTHH:mm:ss…` → `DD-MM-YYYY`
  - `null` / empty → `—`
  - anything unrecognised, including times like `10:30:00`, returned unchanged
- `src/components/SapLiveTable.tsx` — `formatCell` uses `formatDateDisplay` for `format: "date"` columns; `format: "time"` and text columns are unaffected.
- `src/lib/sapApiSchemas.ts` — `mergeColumnsWithData` marks extra columns whose SAP values are ISO date strings as `date`, so unconfigured date fields (Invoice Date, LR Date, E-Way Bill Date, Received Date) also display as dd-mm-yyyy instead of raw ISO.
- `src/lib/dmrExport.ts` — Excel and PDF cells for date columns run through the same formatter, so exports match the table.

## Verification

- New test file `src/test/dmrDisplay.test.ts` asserting: Status moves to index 0 with the rest of the order intact and no status column leaves the list unchanged; `2026-10-12` → `12-10-2026`; `10:30:00` and `ABC` unchanged; `null` → `—`; an extra column holding ISO dates is typed as a date column.
- Run the relevant existing tests and the new date-formatting tests, then check the automatic preview build log.
- Drive the preview with Playwright signed in: confirm the All DMR header row starts with Status, the Date column reads dd-mm-yyyy, the status badge and row colours still render, search and PDF/Excel still work, and Create GRN / Update DMR column order is unchanged.
- Verify Service Entry Sheets Create labels at rest, during hover/fill and keyboard focus, in light/dark mode and at desktop/phone sizes; opening the new sheet must still work, with no SAP submission.
