# Move Change DMR PO Enter into the edit popup

## Requested change
Show the editable PO / OBD Number and its adjacent **Enter** button inside the **Edit & Update in SAP** popup only. The fetched receipt screen shown in the first screenshot must display the PO read-only without an Enter button.

## Confirmed current behavior
- Change DMR currently renders the PO input and Enter button on the fetched receipt card.
- The edit popup uses the shared receipt field layout but does not receive a PO control.
- PO lookup already replaces matching PO-related header and item values, preserves SAP item identifiers, and stages changes without posting automatically.

## Changes
1. Remove the editable PO input and Enter button from the fetched receipt view; retain its normal read-only PO display.
2. Add the PO input and adjacent Enter button to the edit popup opened through **Edit & Update in SAP**. Support both button click and keyboard Enter, with lookup progress and errors displayed there.
3. Bind fetched PO-related header values into the popup immediately, preserving unrelated edits such as invoice details, dates and remarks. Keep the existing matching-item replacement rules and receipt quantities unchanged.
4. Keep lookup changes local to the popup until the existing header save succeeds. Cancel or close discards that popup's PO replacements and aborts pending lookups; it must not leave new item changes on the receipt view. After successful header save, retain corresponding item changes for the existing **Edit Items / Save All to SAP** flow, with no automatic item writes.
5. Preserve existing permission checks, plant checks, posted-receipt locks, unsupported-field warnings, and configured SAP update actions. Other screens using the shared edit popup must remain unchanged.

## Technical details
- Give the shared edit popup optional PO-control integration for Change DMR only.
- Coordinate the popup draft header values and pending item replacements without resetting unrelated typed values when lookup completes.
- Reuse the existing configured lookup and pure PO replacement helpers; do not introduce a new SAP endpoint or change payload contracts.

## Verification
- Tests: no Enter button on the fetched view; opening Edit shows it beside PO; button and keyboard lookup bind values without writes; unrelated popup edits and receipt quantities are preserved.
- Tests: Cancel/close and stale reads do not leak draft replacements; successful header save stages matching item updates with original SAP identifiers; blocked and failed lookups do not permit unintended writes.
- Check the running screen on desktop and phone using simulated SAP responses, and review the build result.

## Deployment boundary
The preview can be updated and checked here. Production requires deploying the updated frontend on your server; real SAP acceptance is not established by simulated checks.
