# Rename two All DMR column headings

## Changes

1. On the **All DMR** table, rename the **Status** heading to **DR Status**.
2. Rename the **Gate ID** heading to **DR ID**.
3. Change only the displayed headings. Keep the existing SAP field names, row values, status badges, filters, column order, History actions, downloads and all create/edit/approval/posting behavior unchanged.
4. Scope the labels to All DMR; do not rename Gate ID or Status on other screens or in the saved SAP API settings.

## Technical details

- Add a small pure column-presentation helper in `src/lib/sapApiSchemas.ts` that recognizes `GateId`/`gate_id` and `GateStatus`/`gate_status` through normalized paths and returns the requested labels without changing column paths.
- Apply that helper at the All DMR schema boundary in `src/pages/SapGateEntries.tsx`, alongside the existing Status-first ordering. Do not change the shared default API field labels in `sapApisStore.ts`, because those are used by other screens.

## Verification

- Extend `src/test/dmrDisplay.test.ts` to cover both naming variants, confirm the exact **DR Status** and **DR ID** labels, and confirm unrelated columns and paths remain unchanged.
- Run the focused tests and check the running All DMR screen for the two new headings, unchanged status values and working History actions.
- Review the latest build check before completion. No database, backend-function or SAP configuration change is needed.
