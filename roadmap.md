# Material document posting update
- [x] Update Gate-ID API defaults and saved configuration migration.
- [x] Match single-item and multi-item payloads and highlight missing inputs.
- [x] Handle all response documents; preserve edits on failure and reset on success.
- [x] Run focused tests and verify the posting screen without changing live SAP data.

## Verification
- All 60 tests passed; preview build OK.
- Signed-in Create GRN verified with intercepted SAP responses: exact single-item and multiple-item requests, Gate ID path, missing serial highlighting, failure retaining edits, duplicate results displayed once, and successful reset.
- No live SAP post performed and no middleware files changed. Publishing remains a separate action.

## Exact files changed
- `src/lib/sapApisStore.ts`
- `src/lib/grnPostConfig.ts`
- `src/lib/grnPostConfig.test.ts`
- `src/lib/grnPostPayload.ts`
- `src/lib/grnPostPayload.test.ts`
- `src/lib/grnPostResult.ts`
- `src/lib/grnPostResult.test.ts`
- `src/hooks/useSapGrnPost.ts`
- `src/pages/GRNCreate.tsx`
- `AGENTS.md`
- `roadmap.md`
- Plan archived from `.lovable/plan.md` to `.lovable/plan/update-post-mat-doc-against-dmr-2026-12-01.md`.