# Preserve DSR classification after creation

## Confirmed findings
- The screenshot shows Gate IDs `2007260126` and `2007260127` labelled **DMR** in All DMR.
- The current creation screen passes the selected receipt type to receipt registration, but shows “DSR created” after SAP success even if registration fails.
- The current Save button already follows the selected tab: Save DMR, Save DSR or Save DER. All three tabs select the same configured creation API independently of receipt type.
- All DMR reads its Type column from saved app receipt metadata, separately from SAP. Missing metadata displays **Unknown**, not DMR, in the current code.
- Neither Gate ID exists in receipt metadata or history in the connected preview database. The screenshot is from the LAN installation, so its exact stored values and deployed code have not been verified. A specific root cause is not yet confirmed.

## Plan
1. **Verify the LAN discrepancy first.** Inspect the saved receipt type and creation-history summary for these exact two Gate IDs; compare them with the DSR save request, its registration response and the deployed frontend version. Determine whether the wrong type was submitted, a pre-existing classification blocked registration, or the LAN screen is running older code. Provide focused read-only diagnostic queries if server access is unavailable.
2. **Make classification reliable.** Keep Save DMR/Save DSR/Save DER tied to the selected tab and continue using the same configured SAP creation API for all three. Preserve the type selected at submission through successful SAP creation and app registration; All DMR must display that saved type, not infer DMR from the API name. Treat an already-saved matching type as an idempotent success; surface a conflicting type explicitly instead of silently overwriting it. Show a clear “SAP saved; receipt registration pending” warning when registration fails, retaining the exact identifier and selected type for a registration-only retry that never recreates the SAP receipt.
3. **Keep All DMR honest.** Display and filter by the verified saved type, preserve Unknown for genuinely unclassified receipts, and refresh receipt metadata after successful registration/recovery. Ensure the selected type also remains consistent for attachments and Dashboard classification.
4. **Correct existing receipts only with evidence.** If the LAN records really contain DMR but their original creation evidence confirms DSR, provide a narrowly scoped, audited correction for these two identifiers only. Check approval/posting dependencies before any correction; do not relabel other receipts or alter SAP data.
5. **Verify and deliver.** Test each tab’s Save label, the shared SAP API, and matching saved type through creation and All DMR readback; include matching duplicates, conflicting classifications, registration failure and retry, filters and attachments. Verify the signed-in flow with intercepted SAP responses and zero live SAP writes. Report exact changed files and the Quality/Production rollout scope.

## Technical boundaries
- Reuse the existing receipt registration, private attachment and configured SAP read paths; receipt type remains app metadata, not an added SAP payload field.
- Preserve plant scope, ownership, permissions, approval attribution and duplicate-posting safeguards. No unrestricted updates or RLS bypasses.
- Add a database migration or protected recovery operation only if the confirmed diagnosis requires it; package canonical deployment copies if backend changes are necessary.
- LAN diagnosis and repair remain pending until its receipt rows and failed registration response can be inspected; the connected preview database cannot establish what happened there.
