# All DMR display, clear Create button and bottom-only fields

## What changes

1. **Status becomes the first column** in the All DMR table. Gate ID, Plant, Date, Vendor and every other column keep their current relative order, just shifted right.
2. **Every date shows as dd-mm-yyyy** — for example SAP's `2026-10-12` appears as `12-10-2026`. Times such as `10:30:00` stay untouched, and blanks still show `—`.
3. **Excel and PDF exports follow the same format** so the downloaded sheet matches what is on screen.
4. **Make the Service Entry Sheets Create button clearly readable** against its coloured heading, with a distinct soft radiant mint-green surface, strong label/icon contrast and the existing left-to-right hover fill. Check both the list's Create button and the form's Create button without changing what either does.
5. **Bottom-only field borders across all screens**, including after clicking or keyboard focusing an input, textarea or dropdown. Remove surrounding focus rings without removing a visible keyboard-focus indicator.
6. **Empty editable fields have an orange bottom border.** Filled fields retain the light logo-teal radiant background and bottom accent. Zero is a filled value, not an empty field.
7. **Required fields left blank after Save/Create/Submit show a red bottom border**, with an accessible error message. Correcting the value clears the missing-field error and restores the filled appearance. Optional empty fields stay orange; read-only/disabled fields are not presented as missing-input warnings.

Search, pagination, status badges/row colours, selection for PDF and Edit / Items actions remain unchanged. Existing required-field rules and draft-save allowances are preserved; no new mandatory fields or SAP payload changes are introduced.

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

- Record the All DMR display, SES Create-button and application-wide field-state tasks in `roadmap.md` after approval; plan mode permits editing only this plan.
- `src/components/ses/SesList.tsx` currently places a `secondary` Create button inside the gradient title strip. Give this action a scoped semantic treatment with an opaque resting surface, readable foreground and sufficient separation from that strip; reuse the shared fill animation and keep its existing click handler.
- Check the `success` Create button in `src/components/ses/SesForm.tsx` as well; change its presentation only if verification shows the label needs improvement. Do not alter shared button colours across unrelated screens.
- Shared `Input`, `Textarea` and `SelectTrigger` currently include full focus-ring utilities; the CSS removes three border sides but those surrounding focus rings remain. Replace field-only rings/outlines with bottom-only focus emphasis using semantic tokens, including native controls and the login field override. Leave action-button borders, checkbox/radio controls and dropdown-menu boundaries unchanged.
- Centralise field appearance with state priority: validation error (red bottom) → empty editable (orange bottom) → filled (teal radiant) → read-only/disabled neutral. Cover controlled/uncontrolled values and dropdown placeholders without changing form values.
- Wire existing validation failures to `aria-invalid` and associated messages wherever Save/Create/Submit currently validates required inputs. SES header checks currently return an alert without marking the header fields; its line errors use full rings. DMR submit currently reports the first missing field by toast; GRN item errors already expose `aria-invalid` but add full rings. Update these presentation paths to bottom-only red errors, reveal/focus the first invalid field or tab, and clear the relevant error when corrected.
- Audit the remaining form-save paths and apply the same presentation to their existing required rules. Preserve server-side validation and secure request construction; no backend or permission changes are needed for these visual states.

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
- Add focused tests for field-state logic: an empty editable value is orange, zero counts as filled, a required empty field after failed validation is red, an optional empty field remains orange, and correcting a missing required value clears its error. Do not test CSS or snapshots.
- Verify field focus and failed validation on SES, Create DMR, Create GRN and other audited save forms at desktop/phone sizes: only the bottom accent appears, required errors are readable, edits remain intact, and keyboard focus is visible. Use blocked/intercepted writes for verification; do not send live SAP writes.
