# Material-document viewing choices
- [x] Add exclusive viewing choices, dynamic titles, and mode-specific fetching.
- [x] Update the specific-read host and add reversal fields.
- [x] Add approved-origin GET routing and middleware setup instructions.
- [x] Verify mode flows and the attached response on desktop/phone using intercepted SAP responses; all 73 frontend tests and origin-validation tests passed, preview build OK.
- [ ] Verify live specific reads: the real request could not reach the middleware with the new header. Deploy the four updated middleware files, set SAP_READ_ALLOWED_ORIGINS to the supplied host, and restart the running service; external deployment required.

## All Mat Doc
- [x] Add the GRN menu entry, live read screen, and non-destructive API defaults.
- [x] Add safe Gate ID filtering, pagination, search, and item identities.
- [x] Run tests and signed-in desktop/mobile checks (all 69 tests passed; screen flows verified using simulated SAP responses; preview build OK).
- [x] Attempt read-only live SAP verification; no SAP writes. Both API definitions are saved in Cloud.
- [x] Explain the SAP rejection in plain language after the user requested clarification.
- [ ] Load real material documents: blocked by SAP rejecting the supplied service with "Service 'ZSD_GATEMATDOC' repository 'SRVD' is not assigned to group 'ZSB_GATEMATDOC_O4'". The SAP team must confirm a working published GET address.

## All Mat Doc files changed
- `src/pages/AllMatDoc.tsx`, `src/hooks/useMaterialDocuments.ts`
- `src/lib/materialDocuments.ts`, `src/lib/materialDocuments.test.ts`
- `src/lib/sapApisStore.ts`, `src/App.tsx`, `src/components/AppShell.tsx`
- `AGENTS.md`, `roadmap.md`, and the archived approved plan.

## Previous material document posting update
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
## GRN Display-only action
- [x] Remove Change; make Display fields read-only and block writes while preserving browsing.
- [x] All 11 focused tests passed; signed-in checks with a real loaded Gate ID verified all tabs read-only, posting disabled, receipt editing restored, and desktop/phone layouts. No SAP writes sent.
