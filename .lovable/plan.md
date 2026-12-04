# M2 — Dynamic receipt forms

## Scope
Add a receipt-type selector to the current **New DMR Entry** screen, defaulting to DMR:
- **DMR** — existing material receipt form.
- **DSR — Daily Service Entry**.
- **DER — Daily Expenses Entry**.

All three use the same existing DMR fields, layout, configured keys, mappings, required rules and quantity validation. They are independent form sessions, not separate SAP services. Implement M2 only; do not start later milestones.

## Form behavior
1. Use a shared dynamic renderer with separate type definitions and fresh form state for the selected receipt type. Update the visible entry title and save label to match DMR, DSR or DER without renaming saved APIs or changing other screens.
2. When switching away from a form with unsaved changes, ask for confirmation. Cancel retains the current type and all values; confirm discards those entries and opens the new type with its normal initial values. Switching back does not restore discarded entries.
3. Reset header values, items, validation attempts, PO lookup results and OCR review state on a confirmed switch. Prevent late lookup responses or old OCR navigation data from filling the new form. Do not switch while a save is in progress.
4. Preserve the existing PO lookup, date/time controls, totals and DMR invoice/OCR handoff. Initial OCR navigation continues to open DMR and applies its data once.
5. Preserve current successful-save navigation and failure retention. Do not add persistent drafts or implement the existing Save Draft control in this milestone.

## SAP and database preservation
- All types reuse the existing Create DMR API selection and submission transport.
- Receipt selection is screen-only: do not send a receipt-type field or change EntryType. Preserve its existing configured-value behavior and the GateHeader builder's `IN` fallback.
- Keep both current request branches intact: GateHeader deep-insert uses its explicit payload builder; other configured requests use their existing configured-field filtering and child key.
- Do not alter endpoints, saved API names/settings, request or response mappings, authentication, middleware, connection credentials, integrations, deployment configuration or dependencies.
- No database schema, migrations, policies or data changes are planned. DSR and DER will not acquire a new persisted discriminator; SAP will receive the same contract as DMR.

## Technical approach
- Add a small receipt-type definition and pure switching/dirty-state helper. Keep type metadata outside outgoing SAP bodies.
- Refactor `src/pages/DMRNew.tsx` only as needed to host the selector and an isolated form session. Preserve its existing exported mapping and validation helpers used by tests.
- Reuse `dmrEntryFields`, `dmrOcrHeader`, `dmrEntryItems`, vehicle date/time adapters, quantity controls, existing alerts, `useSapPoLookup`, `useSapCreate` and global connection handling.
- Do not change `gateCreatePayload.ts`, API bootstrap defaults or OCR API selection to introduce type-specific contracts.
- Record the form-session architecture in `AGENTS.md` and track M2 work in `roadmap.md` during implementation.

## Verification
Add focused tests for:
- DMR as the default and all three types retaining the same configured keys and rules.
- Confirmed switching resets values; cancelled switching preserves them; returning to a discarded type starts fresh.
- Validation and lookup/OCR state cannot leak between receipt types, including delayed lookup completion.
- Identical outgoing bodies for equivalent entries across DMR, DSR and DER, with unchanged EntryType behavior and no receipt-type property. Cover both create branches.
- Required-field and quantity guards, successful-save behavior and retention after rejection.

Run the existing DMR mapping, required-field, quantity, PO-only, vehicle date/time and payload tests alongside new focused tests. Check preview errors and verify signed-in desktop/phone selection, switching, validation and simulated saves with intercepted SAP responses only. **Do not perform live SAP writes or database mutations for verification.**

## Completion report
Report exact changed files, database changes (expected none), integrations reused, tests run and their results, plus any verification limits. Leave unrelated assessment findings and subsequent milestones untouched.