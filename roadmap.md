# All DMR frozen headings and selected-row actions
- [x] Opt All DMR into bounded body scrolling with frozen headings and move row actions beside the SAP status filter, removing its History column.
- [x] 11 worklist/access tests passed. Signed-in simulated desktop/phone checks verified no History column, icons beside SAP status filter, two-row History/Display-link/attachment targets, frozen headings with scrolling body, search/status-filter/Refresh clearing and no page overflow. Zero SAP writes; build OK. Real SAP and reprint retrieval were not invoked.
- [ ] Quality/Production rollout requires operator deployment of the updated frontend.

# DMR-only Tare Weight
- [x] Hide Tare Weight from Create DSR/DER rows, extra fields and validation while preserving DMR and saved receipt views.
- [x] 113 receipt tests passed; signed-in desktop/phone preview confirmed DMR keeps Tare Weight and DSR/DER hide even a configured required field and reach simulated SAP saves. No real SAP writes. Build OK.
- [ ] Quality/Production rollout requires operator deployment of the updated frontend.

# Create DMR Tare Weight and Vendor GST
- [x] Add document-level Tare Weight beside Net Weight across DMR/DSR/DER and map Vendor GST reads/writes to VendorGstNo, preserving custom configured services.
- [x] 151 receipt/OCR/draft/Change regressions passed; signed-in desktop/phone preview verified Tare Weight beside Net Weight, PO VendorGstNo, exact intercepted create fields, returned read-only Display/Change values and shared DSR/DER fields. No real SAP writes. Build OK.
- [ ] Quality/Production rollout and real SAP acceptance require operator deployment of the updated frontend.

# Create GRN Item OK row selection
- [x] Add a dedicated Item OK column after Line with default-checked rows, check all/uncheck all, and per-row local deletion; the Items card-header Delete button is removed.
- [x] Send only checked rows through Create GRN Check, Prepare and Post, with validation and receipt snapshots using the same selection; exact explicit JSON and other posting paths remain unchanged.
- [x] 217 GRN/approval tests passed. Signed-in preview verified default selection, all/none, partial prepared requests, local deletion and final mocked posting with zero real SAP writes; build OK.
- [ ] Quality/Production rollout requires operator deployment of the updated frontend.

# PO quantities and storage from matched PO response
- [x] Added regression coverage for the supplied 68-row PO response shape and 47 invoice rows, including exact `PoQuantity`, `OpenQuantity` and `StorageLocation` mapping.
- [x] Existing application logic required no change: signed-in preview with simulated OCR and PO responses displayed all 47 invoice rows, including duplicate-material PO-item matches and the 6/6/ST00 example, with no SAP writes.
- [ ] Quality/Production display requires deployment of the latest frontend bundle; the live screenshot remains operator-verified.

# Invoice-led OCR and reliable extraction
- [x] Keep invoice rows only and enrich unique code/description matches; tested 47 invoice rows against 96 PO rows across DMR/DSR/DER.
- [x] Surface safe OCR errors and reject incomplete provider output; preserve uploads. 15 function tests passed; OCR/settings functions type-checked and deployed to Cloud. Self-hosted deployment copies regenerated with verified checksums.
- [x] 152 focused frontend tests passed. Signed-in simulated preview verified 47 invoice rows against 96 PO rows in DMR/DSR/DER, code/description matching, quantities, UOM, reviewed edits on repeated Enter and retained-upload OCR failure/explicit retry, with zero SAP writes. Build OK. Real provider extraction was not invoked.
- [ ] Full 47-row OCR verification waits for the complete original PDF and permission to use the configured provider.
- [ ] Quality/Production root-cause confirmation waits for redacted failing function logs and operator deployment.

# DMR2GRN module
- [x] Add configured DmrTracker GET, independent screen access and navigation below Service Entry Sheet; insert-only Cloud screen/API registration verified.
- [x] Display all 22 fields with complete pagination, plant scope, search/sort, Refresh and full-match Excel.
- [x] 54 focused tests passed; signed-in simulated 201-record/three-page preview verified 200 scoped records, later-page search, full Excel, Refresh, failed-page export block and Retry with zero SAP writes. New-screen Access was simulated; real role grants unchanged. Build OK.
- [ ] Quality/Production deployment requires operator installation of frontend and screen registration SQL.

# Create DMR line-item sheet
- [x] Apply the supplied 30-column sequence to the built-in Create DMR/DSR/DER Gate item table, with display-only SI.No and the six required sheet fields.
- [x] Validate only ACCEPTED QTY against matched SAP Open Qty, preserving Invoice Quantity, OCR values, custom schemas and the existing SAP payload contract.
- [x] 147 focused tests passed. Signed-in preview verified the same column sequence and generated SI.No on DMR, DSR and DER, with ACCEPTED QTY present and zero SAP writes; frontend build OK.
- [ ] Quality/Production rollout requires operator deployment of the updated frontend.

# OCR PO units and invoice values
- [x] Prefer each returned PO item UOM without converting invoice quantities.
- [x] Retain extracted document amounts when one invoice expands into multiple PO items; keep reference amounts separate from SAP submission.
- [x] 135 focused tests passed, including reviewed-only SAP amounts, missing extraction, distinct PO units and repeated lookup. Signed-in browser checks verified all three tabs retain one invoice value and payable value across ten PO rows and repeated Enter with zero SAP writes; totals screenshot reviewed. Build clean. OCR/SAP responses were simulated, with preview Plant 2007; Production extraction is not assumed.
- [ ] Production verification needs operator deployment and the actual OCR response if extraction omitted amounts.

# All PO items after OCR capture
- [x] Display every returned PO item, with distinct identities and fresh SAP limits; retain original OCR lines separately without duplicating quantities.
- [x] Preserve exact edited item quantities on repeated Enter and prevent old-PO quantity transfer.
- [x] 76 focused tests passed for DMR/DSR/DER, exact identity, fresh limits, single-item fallback and changed-PO isolation. Signed-in browser verified the supplied ten-item response (scoped to permitted preview Plant 2007), automatic OCR fetch, original quantity 35.24 retained for review, repeated Enter preserving edits, and zero SAP writes. Screenshot reviewed; frontend check clean. Live Production remains operator-verified.
- [ ] Production verification requires operator deployment of updated dist.

# Empty OCR fields from PO
- [x] Fill unidentified single OCR lines from a single PO line; preserve nonempty invoice values and reject ambiguous/conflicting references.
- [x] Treat null/whitespace header fields as empty while preserving plant scope and explicit Save.
- [x] 68 focused tests passed, including DMR/DSR/DER PO Enter filling missing Material/Unit while retaining Quantity with zero SAP writes; null references, ambiguity and conflicting identities covered. Frontend check clean. Live Production OCR/SAP responses remain operator-verified.
- [ ] Production rollout requires the operator's updated frontend deployment.

# Invoice viewing by screen access
- [x] Apply private saved-invoice read access for Approvals or DMR viewers; preserve creator-only staging and evidence write protections.
- [x] Add paperclip viewing to loaded Change and Display receipts.
- [x] Isolated PostgreSQL verified DMR/DSR/DER reads for Approvals-only viewers, private staging, revoked/inactive/anonymous denial and unchanged evidence deletion protections. Focused receipt/attachment/posting tests passed; desktop/phone private preview and approval closure checks passed with simulated files and zero SAP writes. Cloud read policy verified and deployment parity passed; native PDF rendering and Production files remain operator-verified.
- [ ] Quality/Production rollout needs operator server access: updated frontend plus migration 0039.

# DSR new PO replacement
- [x] Confirm shared repeated-reference guard and PATCH-only existing-line transport.
- [x] Allow unique repeated PO references and explicit line replacement review.
- [x] Focused tests cover repeated references, explicit PO/service mappings, missing and ambiguous matches, stale-draft replacement, DMR/DSR/DER, Open Qty, combined saves and Cancel. Signed-in simulated desktop/phone checks verified 3 replaced DSR lines, one atomic request, original IDs, apply-before-save and Cancel with no live SAP writes. Screenshots reviewed and build OK. Production DR responses were not accessible from the assigned preview plants; full SAP line insertion/deletion is not assumed.
- [ ] Production DR 2019260091 and SAP acceptance require operator responses/server access.

# Invoice previews and approval attachments
- [x] Use private local previews and exclude storage navigation from app fallback.
- [x] Add attachments to each approval receipt and its review panel.
- [x] 40 focused tests passed; signed-in desktop/phone checks opened local PDF preview URLs from real approval rows using simulated attachment files, with no app 404 or approval writes. Review attachment closure preserved the approval panel. Screenshots reviewed; build OK. Native PDF rendering and Production files remain operator-verified.
- [ ] Production frontend deployment requires operator server access.

# Change DMR reference-only save fix
- [x] Reproduce OpenQty blocking with simulated SAP responses and zero writes.
- [x] Separate reference previews and enable save-mode-specific validation.
- [x] 98 focused tests passed. Signed-in simulated desktop/phone checks reproduced and fixed OpenQty blocking, verified excluded preview-only values, configured writable OpenQty, one combined save, failure retention, Cancel, refresh and header-only PATCH. Screenshots reviewed; build OK; no real SAP writes.
- [ ] Production deployment and real SAP acceptance require operator access.

# Inline Change DMR combined save
- [x] Enable inline header Edit and PO lookup with visible item drafts.
- [x] Save coordinated header/items atomically with configured target checks.
- [x] 91 focused tests passed; signed-in simulated desktop/phone checks verified read-only initial view, inline Enter, visible replacements, preserved edits, single combined request, failure retention, successful refresh and Cancel with no real SAP writes. Screenshots reviewed; build OK.
- [ ] Production deployment and live SAP acceptance require operator server access.

# Discoverable shared Approval Hierarchy plants
- [x] Read Create/Edit User, user filters, manual registration, shared registered reader, refresh/sync and hierarchy save paths; real preview dropdown lists match (13 active plants), with no real writes. Screenshots show a different deployed dataset.
- [x] Add searchable bounded single-plant hierarchy selection preserving inactive/unregistered safeguards.
- [x] 55 focused tests passed. Signed-in simulated checks verified 2019/2020/2022 search and keyboard selection, registration-to-hierarchy without reload, exact saved IDs, failed reads and phone layout; no real writes or runtime errors. Real preview lists match and real 2018 search/select verified read-only; screenshots reviewed and preview build OK.
- [ ] Production installation and dataset comparison require operator server access.

# Change and Display DMR totals and identifiers
- [x] Show saved Total Amount in both receipt screens and rename visible Gate ID/Gate No to DR ID.
- [x] 50 focused tests passed; signed-in simulated desktop/phone checks confirmed Change/Display totals, DR ID, preserved zero/missing values, no SAP writes or runtime errors; screenshots reviewed and preview build OK. Real SAP response contents are unverified.
- [ ] Production frontend rollout requires operator server access.

# Approval Hierarchy shared plants
- [x] Share active registered plant choices with the user popup, independent of SAP reads.
- [x] Refresh after user-popup plant registration and preserve hierarchy/approver safeguards.
- [x] 85 focused tests passed; signed-in simulated desktop/phone flow verified user-popup registration → hierarchy without reload, eligible chain/exact saved IDs, SAP failure availability, registered-read failure blocking and retry. Screenshots reviewed, zero runtime errors or real writes; preview build OK. Admin membership was simulated; real account permissions remain unchanged.
- [ ] Production frontend rollout requires operator server access.

# Change DMR PO replacement
- [x] Add adjacent Enter and safe PO-to-receipt replacement.
- [x] Carry unsaved changes into configured header/item updates without losing source identities.
- [x] 65 focused tests passed; signed-in intercepted desktop/phone checks verified replacement, preserved invoice/quantities, header refresh retention, atomic item save with original IDs/new Unit, keyboard Enter, missing/wrong-plant/failed reads and posted protection. Screenshots reviewed, zero runtime errors, preview build OK; no real SAP writes. Unsupported configured fields explicitly block saves.
- [ ] Production rollout requires operator server access.

# Clear OCR Plant guidance
- [x] Remove the OCR Select Plant button and shorten the instruction.
- [x] Pulse only the active navbar Plant border, with reduced-motion support.
- [x] 39 focused tests passed; signed-in intercepted browser verified both dropdown variants, pulsing/blur/reduced-motion states, concise mobile guidance and DMR/DSR/DER retained edits and originals without SAP writes; preview build OK.
- [ ] Production frontend rollout requires operator server access.

# Plant-first OCR and manual entry
- [x] Confirm one target plant before extraction and preserve OCR uploads on Plant-only changes.
- [x] Default fresh manual entry to the single selected plant; suppress premature missing-plant banners.
- [x] 129 focused tests passed. Signed-in intercepted browser verified uploaded PDF retention through actual navbar changes, DMR/DSR/DER mismatch correction without losing edits or originals, popup/new-tab previews and manual single-plant defaults; desktop/mobile screenshots reviewed, zero SAP writes/runtime errors and preview build OK.
- [ ] Production frontend rollout requires operator server access.

# Concise plant guidance and retained receipt data
- [x] Remove duplicate navbar warnings and keep concise create-screen guidance.
- [x] Preserve receipt values and originals on Plant-only changes; retain role/access and active-operation safeguards.
- [x] 74 receipt/workspace tests and access/assignment regressions passed. Signed-in intercepted browser verified DMR/DSR/DER matching and nonmatching navbar Plant changes, retained edited vendor/quantities/original PDF, one concise screen warning, lifted plant block and popup/new-tab viewing; desktop/mobile screenshots reviewed, no SAP writes or runtime errors, preview build OK.
- [ ] Quality/Production frontend rollout requires operator server access.

# Top-bar Plant guidance and invoice viewing
- [x] Highlight only the top-bar Plant selector and display a visible mismatch message with a focus action, preserving workspace confirmation and Save safeguards.
- [x] Offer read-only local invoice popup and new-tab actions for every original.
- [x] 32 focused tests passed. Signed-in intercepted desktop/phone checks verified visible top-bar warning, focus action, PDF popup rendering and local new-tab opening, retained quantities, blocked Save, cleared highlight after correction and unchanged unsaved-change confirmation/cancel behavior. Screenshots reviewed; no SAP writes or runtime errors, preview build OK. Image preview and original-URL cleanup covered by tests; real Production acceptance remains operator-owned.
- [ ] Quality/Production frontend rollout requires operator server access.

# OCR plant warning in Create DMR
- [x] Open the extracted receipt and originals even when plant validation fails; show a persistent banner and Plant field error without widening Save eligibility.
- [x] 29 focused tests passed for DMR/DSR/DER transfer, mismatched/mixed plants and correction. Signed-in intercepted preview verified OCR → Create DMR, retained original/quantity, persistent banner, accessible field error, blocked Save and clearing on plant correction; desktop screenshot reviewed, zero SAP writes/runtime errors and preview build OK. Production SAP/OCR acceptance remains unverified.
- [ ] Quality/Production frontend rollout requires operator server access.

# Same-origin browser and internal server middleware
- [x] Keep browser Middleware Base URL /api and resolve it through operator-owned internal configuration in every affected function, without hardcoded LAN IPs, request-origin trust or TLS bypasses.
- [x] 123 focused tests, six isolated signed-in server behavior tests and 12 deployment checks passed; confirmed one approval submission and verified cancellation through /api using simulated SAP reads, unchanged permissions and no live SAP writes. Packaged 62 canonical files with exact byte parity; preview build OK. Exact files and operator settings are in deployment/Backend/SAME-ORIGIN-MIDDLEWARE.md. Corrected an outdated permission-test mock to match the existing receipt-specific server check.
- [ ] Production installation and real SAP acceptance require operator server access; TLS/private-key mismatch and firewall rules remain separate.

# Hierarchy deletion and direct posting
- [x] Add permanent authorized hierarchy deletion with ongoing-workflow guards; migration 0038 applied and authenticated/anonymous execution grants verified.
- [x] Show confirmed missing-hierarchy guidance and open the matching manual screen with the receipt selected, without SAP writes.
- [x] 53 isolated SQL/concurrency tests, 157 focused UI/posting regressions and 12 deployment checks passed. Signed-in intercepted desktop/phone verified cancel/confirmed deletion for DMR/DSR, refresh persistence, correct selected receipts in Create GRN/Service Entry, missing/read-failure messages, zero SAP writes and no runtime errors. Screenshots reviewed; build OK. Packaged 62 canonical files with exact migration parity; rollout files/order are in deployment/Backend/DELETE-HIERARCHY.md.
- [ ] Quality/Production rollout and real SAP acceptance require operator server access.

# Independent posting routes
- [x] Persist editable Manual/Automatic flags with backward-compatible defaults and enforce at least one choice; migration 0037 applied to the connected backend.
- [x] Enforce explicit routes in posting preparation/claims with server-verified plants and preserve approval/duplicate/cancellation safeguards; updated dmr-plants function deployed.
- [x] 206 focused frontend tests, 36 isolated SQL tests, four mocked handler behavior tests and 12 deployment checks passed. Signed-in desktop/mobile controlled checks verified DMR/DSR Manual-only, Automatic-only and Both save/readback, reload persistence, empty-selection rejection, zero-write Automatic-only manual blocking, and a single simulated manual post with document/print readback. Screenshots reviewed, no runtime errors and preview build OK; no live SAP or real setting/receipt writes. Backend flags, RLS and service-only binding grants verified; canonical package parity checked. Rollout instructions are in deployment/Backend/POSTING-ROUTES.md.
- [ ] Production installation and live SAP acceptance require operator server access.

# Posting checkboxes
- [x] Replace posting dropdowns, Add row and row deletion with target-specific Manual/Automatic checkboxes; preserve existing manual access and automatic approval rules.
- [x] 14 focused tests passed; signed-in desktop/mobile checks verified DMR/DSR Automatic and Manual saves/readback with simulated settings, reviewed screenshots, no runtime errors and preview build OK; no real settings or SAP writes.
- [ ] Production frontend rollout requires operator server access.

# Approval posting dropdown clarity
- [x] Remove the misleading manual-screen target; retain Manual and Automatic after approval modes for valid targets and explain both processing routes through the shared information message.
- [x] 11 focused tests passed; signed-in plant 2007 desktop/phone checks verified DMR GRN and DSR SES targets, both modes, and no runtime errors without changing records or posting to SAP.
- [ ] Production frontend rollout requires operator server access; posting rules and saved settings are unchanged.

# Create GRN Open Qty
- [x] Map SAP open quantity separately and display it read-only beside Qty in UnE and in the Quantity tab; keep extra fields under Full item details and posting contracts unchanged.
- [x] 40 focused tests passed; signed-in desktop 950×495 and phone 390×844 selected-DMR checks with simulated SAP reads verified Open Qty 12.75 remains read-only and unchanged when Qty in UnE changes from 2.50 to 3.25; Quantity tab matches, screenshots reviewed, zero SAP writes/runtime errors and preview build OK.
- [ ] Production frontend rollout requires operator server access; no backend or SAP request changes.

# Self-hosted loader logo
- [x] Bundle the approved transparent logo locally and use its imported URL for the image and shimmer mask; preserve loading behavior.
- [x] Verified local logo decoding and light/dark desktop/mobile screenshots, all sizes, reduced motion and workspace-entry completion without runtime errors; 12 loader cleanup tests passed and preview build OK.
- [ ] Production frontend rollout requires operator server access.

# Manual User Management plant entry
- [x] Add manual plant entry in Create/Edit User, select existing active plants or register new codes through existing permissions; preserve exact codes and role pairs and allow registered choices during SAP read errors.
- [x] 41 focused tests passed. Signed-in desktop 950×495 and phone 390×844 checks verified manual 0056 registration, per-plant role assignment, exact saved IDs and edit readback using intercepted records, without real user or SAP changes or runtime errors; screenshots reviewed and preview build OK.
- [ ] Quality/Production frontend rollout requires operator server access; no migration or function changes.

# RITHWIK loading across screens and actions
- [x] Connect one priority-aware full-screen overlay to SAP list/detail reads, dashboard, approvals, admin initial loading, DMR/DSR/DER preparation/create, header/items updates, GRN/SES post/cancel, invoice/OCR/registration and PO/OBD lookup states; preserve SAP and permission safeguards. Static screens render immediately rather than inventing a loading delay.
- [x] 208 distinct focused tests passed, including success/failure/network/timeout completion, independent overlapping tasks, unmount cleanup and alert pauses. Signed-in intercepted desktop 951×495 and phone 390×844 flows verified one simulated SAP write, visible progress, closure before success print or rejected-post details, read-error dismissal and Retry; screenshots reviewed and no runtime errors. Preview build OK; no live SAP or database writes.
- [ ] Production frontend rollout requires operator access to the LAN server; no database update needed for this loader.

# RITHWIK branded loader
- [x] Add reusable small/medium/large/fullscreen loader with transparent logo, orbital rings, shimmer, tagline, status dots and reduced-motion support; use fullscreen during workspace authentication/permission loading.
- [x] 16 existing permission tests passed; browser verified all size options, full-screen desktop/mobile light/dark presentation, real logo loading, no horizontal overflow, reduced motion and normal signed-out workspace → sign-in completion with zero runtime errors. Screenshots reviewed; preview build OK. No authorization, SAP, or backend changes; Production still requires frontend rollout.

# Approval progress and status-first Auto post
- [x] Reproduced Manual-at-approval → Automatic settings → explicit posting with one attempt; tested verified Not posted → new failed attempt retaining uncertainty. The exact LAN failure is not inferred.
- [x] Show complete scoped live SAP status, prevent reposting, enable authorized Auto post only for safely eligible receipts, and show read-only status to submitters. Already-approved opening, Refresh and tabs never start posting; a newly final decision retains automatic posting.
- [x] Add approval, preparation, posting and verification spinners, synchronous duplicate-click guards and saved useful failure notes; preserve uncertainty and authorization safeguards.
- [x] 112 tests passed. Signed-in intercepted desktop 951×495 and phone 390×844 checks verified Manual→Automatic, enabled Auto post, visible busy progress, exactly prepare/claim/finish and one simulated SAP write, returned document readback, print closure and zero-write Refresh with no runtime errors; screenshots reviewed and preview build OK. Submitter read-only behavior and slow approval covered by tests; no real SAP writes or receipt changes.
- [ ] Production receipt 2007260151 diagnosis and Quality/Production rollout require LAN error evidence and operator server access.

# Approval receipt view popup
- [x] Add View beside approval comments and a complete read-only header/items popup using the configured scoped reader; request configured line expansion locally without changing saved settings.
- [x] 38 focused tests passed. Signed-in real receipt 2007260081 displayed its header and both SAP lines on desktop and phone; Refresh and Close preserved search, all fields stayed read-only, popup fit both screens, screenshots reviewed, zero runtime errors or SAP writes. Preview build OK.
- [ ] Quality/Production frontend rollout requires the operator's server access.

# Approvals missing-plant crash
- [x] Reject missing plant identities in shared membership checks and exclude unregistered plant options in scoped Approvals.
- [x] 46 focused regressions passed, including scoped receipts with unregistered SAP plants and rejected reads; signed-in 951×495 preview opened Approvals and completed receipt search with zero page errors and no SAP writes. The searched LAN receipt is absent from preview results.
- [ ] Quality/Production frontend rollout requires the operator's server access; TLS, session and WebSocket errors are separate and unchanged.

# Receipt type correction and explicit save warnings
- [x] Show pre-save Save/Discard confirmation before staging/SAP and exact SweetAlert registration errors; preserve registration-only recovery after SAP success, never misleading SAP discard.
- [x] Add DMR/DSR/DER correction in Change DMR through server-verified plant/Change permission, atomic expected-type checks and audit; block approval/posting/cancellation/linked invoice dependencies and serialize invoice finalization on the same receipt lock.
- [x] 73 focused frontend tests, eight isolated PostgreSQL tests, signed-in isolated server-handler checks and 12 deployment checks passed. Signed-in intercepted browser verified three same-path creates, exact failed-history SweetAlert and registration-only retry, type-change Discard/no-write, DMR→DSR correction and All DMR readback, plus pre-save Discard/no-create; desktop/mobile screenshots reviewed, zero runtime errors. Canonical 58-file package and exact rollout files documented. Cloud migrations 0034/0035 and dmr-plants deployed; no live SAP writes or real receipt edits.
- [ ] LAN receipts 2007260126/127/128 require LAN metadata and operator deployment; no remote SAP writes or speculative record edits.

# Selected-tab receipt classification
- [x] Confirm Save DSR/DER labels and shared SAP API; preserve selected type as app metadata, never infer it from the API name.
- [x] Added insert-only matching-type recovery, precise conflict errors and user/type-scoped registration-only retries after SAP success; selected tab survives reload and failed registration blocks repeat Save.
- [x] 118 distinct focused tests passed across type/history/recovery, forms, attachments, drafts, worklists and Dashboard; signed-in intercepted DSR/DER/DMR saves used one shared SAP path and read back exact types in All DMR, with DSR failed-history reload/retry producing no second create, zero runtime errors; desktop/mobile screenshots reviewed and preview build OK. Exact frontend files and LAN diagnostic queries are in deployment/Backend/RECEIPT-CLASSIFICATION.md.
- [ ] LAN receipts 2007260126/127 are absent from the connected database; diagnosis/correction requires their LAN metadata and original creation evidence. No speculative relabelling.

# Complete Change/Display DMR and Create GRN reads
- [x] Enable the existing configured multi-page All DMR reader on Change DMR, Display DMR and the Create GRN picker without altering SAP writes or PO eligibility.
- [x] Verified later-page Change/Display lookup, refresh and failed-page recovery; signed-in intercepted three-page checks found Gate 2007260125 on all three screens with GRN quantity 7 and Received Date preserved, desktop/mobile screenshots reviewed, zero runtime errors or SAP writes; preview build OK.
- [ ] Quality/Production frontend rollout requires the operator’s server access; no backend changes.

# All DMR complete SAP pagination
- [x] Opt All DMR into the existing configured reader until no nextLink remains, before plant filtering, totals and downloads; other proxy consumers remain unchanged. Dashboard already uses complete reads.
- [x] 47 focused tests passed. Signed-in intercepted browser verified 201 receipts over three pages, last-page search, Refresh and Excel containing all 201 receipts, without runtime errors or SAP writes; preview build OK. Plant choices retain their independent complete read.
- [ ] Quality/Production frontend rollout requires the operator’s server access; no backend changes.

# OCR PO lookup and complete response display
- [x] Fetch the OCR PO automatically once connection/settings are ready; retain manual Enter and protect invoice quantities.
- [x] Map corresponding header/item fields and display every returned PO property read-only; compact item Remarks for all receipt tabs.
- [x] 102 regressions passed; signed-in OCR → Create verified one automatic PO fetch per DMR/DSR/DER, GST 36AABCG1234N1ZS, open quantity 200, retained invoice quantity 25, complete PO Details, compact Remarks and manual Enter. Desktop/mobile reviewed; no runtime errors or SAP writes; preview build OK.
- [ ] Quality/Production frontend rollout requires the operator’s server access; no migration, middleware or function changes.

# Create DMR API safety and permanent API retirement
- [x] Share active POST-only selection across Create, OCR and saved-header presentation; preserve configured line fields.
- [x] Apply migration 0033 removing and blocking the two unwanted API names.
- [x] 119 frontend tests, 3 temporary-table SQL tests and 12 deployment checks passed; signed-in desktop/mobile verified all three line tables, retired settings absent and update-only Save blocked with zero runtime errors or SAP writes.
- [ ] Quality/Production rollout requires operator server access.

# Quality and Production screen-access consistency
- [x] Normalize supported operations from checked screen Access for existing and future role grants without disabling RLS or widening unrelated screens; migration 0032 applied to the connected database.
- [x] Preserve and display the real attachment finalization error across DMR, DSR and DER; retain attachment-only retry.
- [x] 58 frontend, 20 disposable PostgreSQL and 12 deployment tests passed; signed-in intercepted browser verified exact error, duplicate-save block, attachment-only retry and All DMR navigation without SAP writes. Canonical package parity verified; deployment instructions added.
- [ ] Apply on Quality and Production: requires the operator’s server access and exact failed attachment response.

# Vendor GST PO response mapping
- [x] Map PO VendorGstNo to the existing Vendor GST field after Vendor Name in DMR, DSR and DER, preserving configured keys and SAP create contracts.
- [x] Align GST validation with the same response property; 87 focused tests passed and signed-in browser checks verified 36AABCG1234N1ZS in all three tabs with no runtime errors or SAP writes.
- Quality/Production require the frontend update only; operator deployment remains outside this workspace.

# Controlled refresh and separate Glassy appearance
- [x] Removed focus/visibility and timed background reloads while retaining screen-entry, explicit Refresh, and real local/cross-tab workflow notifications.
- [x] Added a browser-persisted Light/Glassy switcher with reference-inspired pastel glass surfaces and complete card borders; Light remains the unchanged default.
- [x] Hardened incomplete Dashboard status cells. All 974 tests passed; signed-in browser checks verified zero SAP/polling requests from filter input, focus, visibility, or 11 idle seconds, intended Refresh/navigation/workflow reads, appearance persistence, restored Light styling, desktop/mobile screens, no runtime errors, and no SAP writes.
- [ ] Quality/Production frontend rollout requires the operator; no migration, middleware, or function changes.
- Application files: src/App.tsx; src/components/AppearanceToggle.tsx, AppShell.tsx, SapLiveTable.tsx, dashboard/DashboardCharts.tsx, dashboard/DashboardTable.tsx, ui/sonner.tsx; src/index.css; src/lib/receiptUpdates.ts; src/pages/AllMatDoc.tsx, AllPoList.tsx, Dashboard.tsx, admin/ApprovalHierarchyTab.tsx.
- Tests: src/lib/receiptUpdates.test.ts and src/components/dashboard/DashboardTable.test.tsx. Documentation: roadmap.md and the archived approved plan.

# Dashboard vertical bars and richer receipt table
- [x] Converted Receipts by plant and Posting by process to vertical bars in one 6/6 row from 768px; trend line chart unchanged.
- [x] Added Posting State / Review Note / Approval Status explanations and Approval Status, PO/Reference, Vehicle Number, Line Items and Remarks columns to the table and Excel export.
- [x] Added scope-aware approval snapshot read with honest failures, numeric-safe search/sort and focused tests; 973 frontend tests passed and TypeScript/build are clean.
- [x] Signed-in intercepted checks at 951x495 and 390x844 verified vertical bars side by side and stacked, exact count labels, material document/SES values, new columns, explanations, numeric sorting, vehicle/numeric search and Excel download; no runtime errors or SAP writes.
- [ ] Quality/Production frontend rollout needs the operator; no migration, middleware or function changes.

# Admin multi-plant navbar and Dashboard spacing
- [x] Enable Admin / Sharvi Admin checkbox plants and combined scoped data while preserving receipt safeguards.
- [x] Set Dashboard-only side spacing to 4px.
- [x] 283 focused regressions passed; signed-in intercepted desktop/mobile verified combined counts, All DMR/All Mat Doc, receipt Plant selection, unsaved-change protection, role switching, select/clear and 4px spacing; no runtime errors or SAP writes.
- [ ] Quality/Production frontend rollout requires operator access; exact files are listed in deployment/Backend/WORKSPACE-SCOPE.md.

# Dashboard reference-inspired visual refresh
- [x] Apply coordinated gradient receipt totals, tinted filters, horizontal shaded charts and matching table accents without changing data logic.
- [x] 99 dashboard regressions passed; signed-in intercepted browser flow verified exact counts, shaded bars/tooltips, filters, export, sorting/paging, Plant/Role switching, error/retry and empty states. Desktop/mobile light/dark screenshots reviewed; no live SAP writes or runtime errors; preview build OK.
- Quality/Production rollout needs the operator; frontend-only change.

# Live DMR / DSR dashboard
- [x] Replace sample data with complete configured All DMR / All Mat Doc reads and saved classifications; preserve scope and read-only behavior.
- [x] Add live counts, type/date filters, plant/process/trend charts, complete searchable/sortable table and full-match Excel export.
- [x] 89 focused regressions passed for counts, cancellations/reposting, exact Gate joins, configured keys, later pages, scope, failed reads, full export and access. Signed-in intercepted browser checks at 951×495 and 390×844 verified 43 receipts, charts, table paging/sorting, type/date/search filters, Refresh, failure/Retry and Plant/Role switching with no runtime errors or live SAP writes. The downloaded workbook contains all 43 matching receipts plus one unmatched document; preview build OK.
- [ ] Quality/Production frontend installation waits on operator access.

# Prevent OCR EntryType errors
- [x] Exclude EntryType from OCR requests and transfer; send IN in DMR/DSR/DER creation and recover stale drafts safely without changing existing receipts.
- [x] 115 focused regressions passed, including stale drafts and unchanged saved-receipt edits. Signed-in browser checks verified OCR original transfer, IN in one simulated SAP save per type, attachment finalization and All DMR readback, with no runtime errors or live SAP writes; preview build OK.
- [ ] Quality/Production frontend installation requires the operator; remote server access is unavailable.

# Same fields in DMR, DSR and DER tabs
- [x] Keep the existing tabs and show identical fields, including Vehicle Number beside Remarks and hidden EntryType with its saved value.
- [x] Add type-scoped Save Draft and OCR invoice attachments, preserving existing DMR drafts, pending recovery, private storage and one-create retry safeguards.
- [x] Apply and package migration 0031 for same-type invoice finalization; 91 focused tests, TypeScript and 12 deployment checks passed.
- [x] Verified signed-in desktop/mobile identical fields, isolated drafts and one simulated successful save per type with recorded type history and no runtime errors; 100 focused regressions passed. OCR transfer/linking is covered by tests; full browser OCR/History flow remains unverified. Disposable SQL tests could not run because database creation is denied.
- Temporary tester profile and assignments were removed; its unassigned master test role remains protected against deletion by the existing database safeguard.
- [ ] Quality/Production frontend and migration installation waits on the operator; no middleware or function changes.

# User Plant and Roles checkbox dropdowns
- [x] Add Select all and Unselect all to Plant, Roles and each plant's role dropdown, preserving assignment cleanup and disabled options.
- [x] Verified 15 focused tests and signed-in 951×495 / 390×844 checks with simulated requests: bulk select/clear, individual and keyboard toggles, exact saved pairs and Edit readback; no runtime errors or real user changes.
- Frontend-only update; no migrations, middleware or server function changes. Quality/Production deployment requires the operator.

# Vehicle Number beside Remarks
- [x] Combine Vehicle Number and Remarks in one shared header row; retain full-width Remarks when no vehicle field is configured.
- [x] Verified 78 focused tests and signed-in Create, draft resume, save, Change and Display at 1280×900, 951×495 and 390×844 using intercepted SAP requests; desktop fields share one row, mobile stacks cleanly, values read back and no runtime errors occur.
- Frontend-only update; Quality/Production installation requires the operator, with no migration or function changes.

# Vehicle Number before Remarks
- [x] Move configured Vehicle Number into the shared header row before Remarks, retaining actual SAP keys and validation.
- [x] Verified 78 focused tests and signed-in desktop/mobile Create, draft resume, save, Change and Display with intercepted SAP responses; Vehicle Number appears once before Remarks, values persist and no runtime errors occur.
- Frontend-only update; Production deployment requires the operator, with no migration or function changes.

# DMR header Remarks and hidden EntryType
- [x] Hide EntryType without changing saved contract values; add multiline header Remarks and preserve SAP settings.
- [x] Verify draft/create/update/readback, All DMR reported export columns, and desktop/mobile without live SAP writes: 132 tests passed; signed-in 951×495 and 390×844 checks confirmed draft resume, one create plus one Remarks-only update, saved-value display, retained IN and zero runtime errors.
- Frontend-only rollout; no migrations, middleware, backend functions or saved SAP settings changed. Quality/Production installation remains an operator action because remote access is unavailable.
- Application files: src/pages/DMRNew.tsx, src/pages/SapGateEntries.tsx, src/lib/dmrEntryForm.ts, src/lib/dmrHeader.ts, src/components/DmrHeaderFields.tsx, src/components/EditHeaderDialog.tsx, src/components/SapLiveTable.tsx.
- Tests: src/lib/dmrEntryForm.test.ts, src/lib/dmrHeader.test.ts, src/test/receiptEntry.test.tsx, src/test/dmrInvoiceDraft.test.tsx, src/test/dmrSavedHeaders.test.tsx, src/test/receiptWorklistTable.test.tsx. Documentation: AGENTS.md, roadmap.md and the archived approved plan.

# Single approval cancellation action
- [x] Remove the separate SAP cancellation-check control from the Cancellation tab and keep Cancel GRN using the configured action.
- [x] Retain server authorization and uncertain-attempt protection, with read-only recovery through the same control.
- [x] Verify focused cancellation tests and signed-in browser flow without live SAP writes: 28 tests passed; desktop 951×495 and phone 390×844 confirmed one cancellation, Cancelled read-back, retained popup, no replay on Refresh, and zero runtime errors using intercepted responses.
- [ ] Quality installation waits on the operator; remote server access is unavailable.

# Approver GRN cancellation
- [x] Enable receipt-specific Approver cancellation in the Cancellation tab with server reservation and verified reversal.
- [x] Verify authorization, duplicate protection, popup flow and desktop/mobile without live SAP writes.
- [x] Package exact frontend, function and migration files for Quality/Production.
- [ ] Quality/Production installation and real-account acceptance wait on operator access to those servers; no live SAP cancellation is authorized.
- 56 focused frontend tests, 19 disposable SQL tests, 9 intercepted server tests and 12 deployment checks passed. Signed-in temporary-tester desktop/phone checks verified assigned-Approver confirmation, a single controlled cancellation, read-back Cancelled status, retained parent popup and unrelated-role denial with zero runtime errors. Both functions deployed to Cloud and rejected invalid sessions. Exact files and rollout order are in deployment/Backend/APPROVER-GRN-CANCELLATION.md. Quality DMR 2007260107 is absent from the connected Cloud database, so its real role/deployed state is unverified.

# Manually closed posting and print popups
- [x] Preserve posting and print state through approval refreshes and allow successful manual GRN printing.
- [x] Keep parent open until explicitly closed and block accidental dismissal.
- [x] Verify focused tests and browser popup sequence without live SAP writes.
- 59 focused tests passed. Signed-in temporary-test-account desktop (1269×634) and phone (390×844) checks verified automatic GRN+SES and manual GRN, print preservation across refresh/printing, blocked Escape/outside-click dismissal, print-only closure, subsequent parent closure and no replay on Refresh; zero runtime errors and no live SAP or database writes. Preview build OK.
- Frontend-only Quality/Production update remains an operator deployment; no migration or backend change. Exact application/test files: src/components/ReceiptApprovalPanel.tsx, src/components/ReceiptPostingPanel.tsx, src/components/GrnReceiptPreview.tsx, src/lib/approvalGrnReceipt.ts, src/lib/approvalGrnReceipt.test.ts, src/test/postingPopupLifecycle.test.tsx. Documentation: src/lib/AGENTS.md, roadmap.md and the archived approved plan.

# Plant and Role workspace selection
- [x] Add assigned Plant and Role dropdowns beside Full Screen and remove top-bar search.
- [x] Apply selected-role screen access and shared plant scope to operational readers, forms and record details without changing SAP contracts.
- [x] Verify role switching, plant filtering, direct addresses, Excel contents and desktop/phone layouts; report exact delivery files.
- 280 tests across 25 affected test files passed. Signed-in temporary-test-user browser checks verified two-plant data switching, applicable role options, selected-role menus, direct-record exclusion, plant-only Excel contents and preserved edits after cancelling a scope change. Desktop/phone views fit, with no page errors or update-depth errors. SAP/configuration responses were simulated; no live SAP writes or real assignment changes. Legacy records without verified plant identities are excluded rather than assigned invented plants. Quality/Production require the frontend-only operator rollout in deployment/Backend/WORKSPACE-SCOPE.md; remote server access is unavailable.

# Access-only screen permissions
- [x] Remove Actions and show one Access checkbox per screen; preserve module lists, Select all and the single User Management link.
- [x] Normalize supported screen operations from Access when an administrator saves, preserving hidden flags and approval safeguards.
- [x] Verify focused regressions, signed-in save/readback and desktop/phone layouts without live SAP writes.
- 85 focused permission/approval tests passed. A signed-in temporary tester saved and reloaded Access-only grants: formerly view-only Create DMR gained its enabled Save DMR button, Change DMR edit and API Create/Edit/Delete permissions read back true, and clearing Approvals Access revoked its approval flag. GRN stayed blocked and Display DMR access was preserved. Desktop/phone cards and the single menu link fit, without runtime errors or SAP writes; temporary profile, roles and permissions removed. No migration or approval-rule changes; preview build OK.

# Restore single User Management menu link
- [x] Replace the unwanted four-item sidebar submenu with one direct User Management link; keep page tabs and permission cards unchanged.
- [x] Keep the link available to any permitted administration section without broadening access.
- [x] Verify focused navigation regressions, signed-in tab access and desktop/phone menus.
- 34 focused tests passed. A signed-in temporary tester separately verified Users-only, Roles-only, Screen Permissions-only and Approval Hierarchies-only access through the single link on desktop/phone, with other tabs absent; no administration access hid the link. DMR/GRN cards were unchanged. No runtime errors, browser SAP writes or schema changes; temporary profile, role and permissions removed. Preview build OK.

# Complete DMR and GRN screen lists
- [x] Show four DMR and four GRN menu screens in module cards, retaining Access, Actions and Select all.
- [x] Keep missing entries visible but disabled without fabricated permission IDs; preserve Display DMR grants.
- [x] Verify focused tests, signed-in save/reload, menu/direct-address access and desktop/phone layouts.
- 26 focused tests passed. A signed-in temporary tester saved All DMR-only access and read it back after reload; DMR/GRN Select all and actions, permitted menu entries, four blocked direct addresses and the allowed All DMR page were verified. Desktop/phone screenshots fit, with no runtime errors. An intercepted older-screen registry retained missing rows safely. Temporary profile, roles and permissions removed; no live SAP writes or new migrations. Preview build OK.

# Independent screen permissions and module cards
- [x] Replace the shared table with module cards and one independent screen checkbox per row.
- [x] Migrate existing access safely and enforce separate routes, menu entries, actions and server-side permissions.
- [x] Verify save/reload, direct-address denial, approval compatibility and desktop/mobile layout; package Quality/Production rollout.

- 275 focused frontend/approval regressions, seven disposable PostgreSQL migration tests, two isolated function tests and 12 deployment checks passed. Existing roles had zero migration access mismatches. Signed-in temporary-user checks saved/reloaded separate grants, blocked six direct addresses, opened permitted screens, verified authenticated server permissions and read-only controls, and checked desktop/phone layouts without runtime errors or live SAP writes. Temporary roles, permissions and profile removed; preview build OK.
- Cloud migrations 0026/0027 and the two changed functions are deployed. Quality/Production require the operator rollout in deployment/Backend/SCREEN-PERMISSIONS.md; remote server access is unavailable here.

# Clearer role permissions
- [x] Group modules and shared screens; replace global Approve with Approvals-only control and preserve stored access.
- [x] Verify matrix rules, permission save/reload, read-only controls and desktop/mobile layout.
- 42 focused tests passed; signed-in temporary tester saved and reloaded DMR Edit and Approvals Approve/Reject, preserving the legacy DMR approval flag. Read-only controls and desktop/phone layouts verified; temporary data removed. No SAP writes or schema changes; preview build OK.

# Editable Create DMR EntryType default
- [x] Initialize blank configured EntryType to IN, preserve explicit defaults/OCR/drafts and user edits, and keep other receipt types unchanged.
- [x] Verify default/edit/save and response-derived fields with focused regressions and simulated SAP browser checks.
- Signed-in test-account browser verified IN on initial and fresh opening, edited OUT in one simulated SAP request and successful list navigation, with no runtime errors. Focused tests cover delayed settings, response fallback, explicit defaults, OCR/drafts and unchanged receipt/payload behavior; no live SAP writes or database changes. Preview build OK.

# Read-only OCR originals in Create DMR
- [x] Replace manual Create DMR attachment controls with transferred OCR filenames, sizes and local View links; retain All DMR attachments.
- [x] Verify edited form save, multiple-original linking, retry safety and desktop/mobile preview without live SAP writes.
- 75 focused regressions passed; signed-in test-account OCR → Create DMR verified both original filenames, local PDF View, edited Plant, one simulated SAP create, two attachment links, History View/exact-byte Download and clean manual entry. Desktop/phone screenshots fit; no runtime errors. Storage and SAP responses were simulated; no real records changed. Preview build OK.

# All DMR plants and invoice attachments
- [x] Add Plant filter and move History beside Status without changing other tables or exports.
- [x] Add private invoice storage, protected staging/finalization, OCR transfer, manual upload and History view/download.
- [x] Verify focused tests, signed-in save/link/download, authorization and desktop/mobile states; package Quality/Production update.
- 108 focused tests and 12 deployment checks passed. Disposable PostgreSQL verified private staging, receipt ownership, view-only access, denied anonymous/forged writes, immutable finalized evidence and cleanup serialization. Signed-in test-account OCR and manual upload flowed through one simulated SAP create, real private storage/link/readback, signed View and exact-byte Download; attachment-only retry survived reload, with no runtime errors or live SAP writes. Test uploads/records/permissions removed.
- Quality/Production installation remains an operator action: back up database plus storage, verify prerequisites through 0023, apply 0024 and 0025, create the private bucket through the Storage API, and deploy frontend. Instructions and exact changed files are in deployment/Backend/INVOICE-ATTACHMENTS.md; remote access is unavailable.

# Specific users at approval levels
- [x] Replace role-only choices with eligible user/role choices; display only the selected identity and support distinct users sharing a role.
- [x] Save and snapshot user assignments; enforce assigned-user eligibility across decisions, inbox and posting authorization while preserving legacy rounds.
- [x] Package the Production update and verify SQL, focused tests and signed-in desktop/mobile save/readback without live SAP or real approval writes.

- 130 focused approval/posting regressions and 12 deployment checks passed; all 43 canonical files packaged. Disposable PostgreSQL verified same-role user saves/readback, per-round snapshots, unselected-user rejection, next-level routing, stale rounds, new-round assignments, posting reservations, legacy compatibility and grants.
- Signed-in real-user choices and legacy Review/matrix checked; intercepted two-user same-role save/readback, duplicate disabling, paired reorder, phone layout, error/retry and selected current/next matrix verified without runtime errors, real hierarchy saves, approval decisions or SAP writes. Preview build OK.
- Separate Production rollout requires the operator to back up, verify prerequisites through 0022, apply packaged 0023 and deploy the frontend. Remote server access is not available here. Existing hierarchies need explicit user selections before new rounds; existing role-based rounds are unchanged.

# Clear hierarchy role/person details
- [x] Keep role selectors/options role-only and show each eligible person's Role, User ID and Name below the selected level; preserve loading/errors, missing assignments and disabled roles.
- [x] Nine hierarchy/eligibility regressions passed; signed-in real role-only selector and labelled people verified on desktop/phone. Eight ineligible role options remain disabled; intercepted long-name, empty-assignment, error/retry checks passed without overflow or runtime errors. No hierarchy saves or SAP writes; background settings/log writes blocked. Preview build OK.

# Approver matrix and request stage
- [x] Replace inline table with an Approver matrix button and read-only popup showing eligible people, actual approvers, current/next stages and rejection.
- [x] Derive recorded actors from current-round history including decisions without comments; retain existing protected reads and keep Review/comments unchanged.
- [x] Signed-in real DMR matrix verified with names/IDs and current final-level stage; desktop/phone intercepted checks verified actual approval author, older-round exclusion, multiple eligible people, empty assignments, rejection/completion, retry/refresh and unchanged comments. No runtime errors, approval decisions or SAP writes; background settings/log writes blocked.
- [x] 52 focused approval/matrix regression tests passed, including missing rejection-author evidence; preview build OK. No database, middleware or SAP contract changes.

# Approver table beside comments
- [x] Add paired receipt-scoped approver names/SAP User IDs, preserve eligibility and existing names, and display every level beside Approval comments.
- [x] Remove duplicate Decision history from Review without deleting stored history or changing actions.
- [x] 43 focused tests, disposable SQL identity/eligibility/isolation/grant tests and 12 deployment checks passed; migration 0022 packaged with all 42 canonical checksums. Preview build OK.
- [x] Signed-in real receipt table and named comments verified; Review has no Decision history. Intercepted two-level/multiple-person desktop and phone checks fit without overflow or runtime errors; no approval decisions or SAP writes attempted, background settings/log writes blocked.
- Separate Production server rollout remains an operator action: verify prerequisites through 0021, back up, apply packaged 0022 and deploy the updated frontend; no middleware or function-runner change needed.

# Approver details and named comments
- [x] Move current approvers beside Review and add a read-only named-comments popup with shared named decision history.
- [x] Show plant-scoped role/person details in Approval Hierarchy, disable ineligible new selections and preserve existing levels; refresh on focus, visible-page polling and explicit refresh.
- [x] 50 focused tests, disposable SQL attribution/eligibility/scope/grant tests and 12 deployment checks passed; all 41 canonical files packaged. Preview build OK.
- [x] Signed-in real inbox/comments/history checked on desktop/phone. Hierarchy used real assignments with intercepted SAP plant reads; verified eligible identities, eight disabled roles, full labels and preserved empty-assignment level. Intercepted comment failures/retry, empty and long-comment states passed without approval/SAP writes or runtime errors.
- Separate Production server update remains an operator action: confirm prerequisites through 0020, apply packaged 0021 and deploy frontend; no middleware/function-runner changes required. Live SAP plant-source availability was not validated in the hierarchy check.

# DMR approver names
- [x] Add a receipt-scoped authorized name lookup without widening directory permissions or changing approval/SAP actions.
- [x] Display the complete level list and current pending approver names in the window and inbox.
- [x] 41 focused tests and 12 deployment checks passed; disposable SQL tests verified receipt scoping, plant/global roles, inactive/deleted users, empty assignments, grants and viewer authorization. All 40 canonical package checksums generated; preview build OK.
- [x] Signed-in read-only checks of real DMR 2007260081 showed Sunil Kumar in inbox and window on desktop/phone, with no runtime errors. Intercepted three-name phone check fit without overflow; no approval decisions or SAP writes sent.
- Separate Production server rollout is an operator action: apply packaged 0020 only after confirming prerequisites through 0019, and deploy the updated frontend. No middleware/function-runner update required for this feature.

# Create DMR duplicate invoices and browser draft
- [x] Check every configured All DMR page for the same Plant + Vendor Code + Invoice Number; block duplicates and failed/unsettled checks in the field and Save DMR preflight. The Cloud Get DMR List endpoint has no configured filter; server-specific filters remain unchanged.
- [x] Save one user-scoped browser draft with explicit resume/delete, incomplete-entry support and version-matched successful-save cleanup; no SAP writes from draft actions.
- [x] 80 focused regression tests passed. Signed-in desktop/mobile intercepted checks verified page-2 duplicate blocking, clear field errors, draft reload/resume/update/delete, read-failure retry and exactly one simulated SAP create with draft cleanup; zero runtime errors or live SAP/database writes. Preview build OK.

# Create DMR Received Date
- [x] Restrict the Shadcn picker and Save DMR validation to today and the previous two local calendar days, preserving configured SAP keys and other receipt/date screens.
- [x] 17 focused date/form tests passed; signed-in desktop/mobile checks confirmed only December 7–9 enabled on December 9 and selected dates read back correctly. Preview build OK; no live SAP writes.

# LAN middleware verification
- [x] Share exact-origin server allowlisting across plant verification, existing-DMR registration and GRN cancellation reads; keep Cloud restrictions and authorization unchanged.
- [x] Add self-hosted instructions for function-source updates, environment mapping, runner-only recreation and trusted TLS.
- [x] 56 focused URL/plant/cancellation tests, two authenticated intercepted function tests and 12 offline deployment tests passed; all 39 canonical file checksums matched. Preview build OK; no live SAP or database changes.
- [ ] Install on the user's Production server and validate authenticated SAP plant reads; blocked on operator access to the remote server and its function-runner/certificate configuration.

# Production deployment on public IP
- [x] Provide isolated Production environment and HTTPS Nginx templates, port checks and clear server steps.
- [x] Preserve canonical migrations/functions, authorization, Quality/PMS stacks and secret-free packaging.
- [x] Run offline deployment tests and record exact changed files.
- 12 offline tests passed; all 38 canonical checksums matched. Temporary Nginx HTTPS checks passed for frontend, SPA fallback, middleware and unchanged auth/REST/functions/storage paths; all temporary services stopped. Preview build OK.
- Remote installation is not performed: actual Compose/version/volume review, port/router availability, private Production keys and a trusted IP certificate must be supplied on the server. No policies disabled, Quality/PMS data copied, live SAP writes or paid OCR.
- Exact changed files: deployment/AGENTS.md; deployment/Nginx/DMR_Production; deployment/Production/Backend/.env.example; deployment/Production/Backend/README.md; deployment/Production/Frontend/.env.example; deployment/Production/Middleware/.env.example; deployment/Production/README.md; deployment/README.md; deployment/scripts/check-production-ports.sh; deployment/test_deployment.py; roadmap.md.

# Server backend deployment package
- [x] Package canonical baseline/incremental migrations and all runtime function sources under deployment/Backend.
- [x] Document prerequisite review, existing local function runner, secret handling and safe verification.
- [x] Eight offline tests and all 38 file checksums passed; no live database or SAP changes.

# User table and approval configuration controls
- [x] Compact Plants/Roles popups and nonwrapping user table values.
- [x] Add posting rows with Manual/GRN/SES target and independent posting modes; preserve existing contracts.
- [x] SweetAlert confirmation before removing posting rows or approval levels.
- [x] Run focused tests and signed-in screen checks without live SAP or configuration writes.

- 44 focused tests passed; signed-in desktop (1269px) and phone (390px) checks verified popups, row selection, modes, intercepted save/readback, duplicate blocking, and confirm/cancel for both deletion actions; no runtime errors.
- No live SAP writes or real user/hierarchy changes. Manual is an existing-screen option, not an added SAP target.
- Changed files: src/pages/admin/UsersTab.tsx, src/pages/admin/ApprovalHierarchyTab.tsx, src/lib/approvalPostingConfig.ts, src/lib/approvalPostingConfig.test.ts, src/test/approvalHierarchyControls.test.tsx, roadmap.md.

# Independent GRN and SES approval posting
- [x] Save independent rows and preserve existing settings.
- [x] Coordinate per-target automatic posting, status, SES date and GRN print.
- [x] 103 focused tests passed; disposable PostgreSQL tests verified backfill, duplicate targets, legacy saves, mode/authorization checks, atomic claims, uncertain locks, intermediate approvals, stale rounds and grants. Signed-in intercepted desktop/mobile checks verified both settings save/readback, final approval, exactly one GRN followed by one SES, actual returned references, one Print invocation, Cancel, Refresh and reopen without repost. Zero runtime errors; preview build OK.
- No live SAP writes, real hierarchy mode changes, receipt-classification changes or paid OCR. Live SAP acceptance remains unverified; publish the frontend before using both rows.
- Changed files: src/pages/admin/ApprovalHierarchyTab.tsx; src/components/ReceiptPostingPanel.tsx; src/lib/approvalPostingConfig.ts; src/lib/approvalSapPosting.ts; src/lib/approvalSapPosting.test.ts; src/test/receiptPostingRefresh.test.tsx; src/test/approvalPostingConfig.sql; src/lib/AGENTS.md; roadmap.md; drizzle/migrations/0018_independent_approval_posting_targets.sql; drizzle/migrations/0019_serialize_legacy_posting_settings.sql; generated src/integrations/supabase/types.ts, drizzle/migrations/meta/_journal.json, 0018_snapshot.json and 0019_snapshot.json; approved plan archive (replaces .lovable/plan.md).

# Update Unknown receipts to DMR
- [x] Clarify the existing protected All DMR action and approval guidance; retain confirmed saved classification, known types, and automatic list refresh.
- [x] 28 focused tests passed; signed-in isolated desktop/mobile checks verified preview confirmation, saved DMR readback, DSR preservation, approval submission and information icons. Zero SAP writes or runtime errors; preview build OK.
- No real receipts updated; administrators must preview and confirm in All DMR. Live SAP registration acceptance remains unverified.
- Changed files: src/components/DmrRegistrationButton.tsx, src/components/ReceiptApprovalPanel.tsx, src/test/dmrRegistrationButton.test.tsx, roadmap.md and archived approved plan.
- Existing M8/security and live SAP acceptance remain outside this request.

# Latest successful GRN reprint
- [x] Read the live configured SAP lookup: 10 rows on one page; 5000001837/1839 are reversed by 5000001838/1842, and 5000001844 / 2026 is active and matches the saved successful posting. Corrected latest-reference selection and request matching without writes.
- [x] Reprint is shown only for GR POSTED / SES POSTED DMRs and hidden for cancelled, blank and other statuses; errors use a short summary and clickable information details. Preserve DMR-only print scope; no separate SES form.
- [x] 55 focused tests passed. Signed-in intercepted desktop/mobile All DMR checks verified latest SAP reference, exact submitted quantities, both eligible statuses, hidden cancelled/blank/open rows, printer tooltip, Print/Close, blocked missing latest target and safe retry. Zero SAP writes or runtime errors; preview build OK.
- No SAP endpoints, middleware, permissions, hierarchies or real receipt records changed. Live SAP document lookup/selection verified; full print interaction verified with intercepted data, not the real user session. Publish frontend to use the fix on the live site. Existing M8/security work remains outside this request.
- Changed files: src/lib/grnReprint.ts, grnReprint.test.ts, AGENTS.md; src/components/GrnReprintButton.tsx, DmrRowActions.tsx; src/test/grnReprintButton.test.tsx; roadmap.md; archived approved plan.

# Clear approval history and SAP controls
- [x] Red Reject history border; separate Posting, Cancellation and History tabs with shared current status.
- [x] Top-right read-only Refresh; explicit guarded continuation and administrator-aware verification guidance.
- [x] 130 focused tests passed; signed-in intercepted desktop/mobile checks verified red rejection borders, administrator guidance, zero-write Refresh/tab changes for Uncertain/Prepared/NeedsPreparation, cancellation confirmation and evidence history, correct original/reversal references, final automatic posting/printing, no intermediate-level print, rejection/missing-document guards and no repost on reopen. Preview build OK; zero runtime exceptions and no live SAP writes.
- No SAP endpoints, payloads, permissions, hierarchies or real receipt records changed. Live SAP acceptance remains unverified; publish frontend to use changes live. Existing M8/security work remains outside this approved scope.
- Changed files: src/components/ReceiptApprovalPanel.tsx, ReceiptPostingPanel.tsx, GrnCancellationButton.tsx, PostedGrnCancelButton.tsx, SapPostingHistory.tsx; src/lib/receiptPosting.ts, receiptPosting.test.ts, receiptHistory.ts, receiptHistory.test.ts, AGENTS.md; src/test/receiptPostingRefresh.test.tsx; roadmap.md; archived approved plan.

# User plant roles and SAP status refresh
- [x] Allow multiple selected roles per plant and preserve every saved assignment on edit/save.
- [x] Remove duplicate plant names and clarify uncertain posting guidance with verified Posted/NotPosted steps.
- [x] Refresh shows loading and success/failure/unchanged-lock feedback, preserves uncertainty safeguards, and retains eligible automatic resumption. Long information popovers respect available viewport height.
- [x] 63 focused tests passed: multi-role pair preservation, removed/duplicate pairs, save/reopen, Uncertain/InFlight no-write refresh, read failures, verified NotPosted resumption with exactly one intercepted dispatch, retry of failed read-only preparation, and existing print guards. Signed-in intercepted desktop/mobile browser checks verified multi-role save/readback, simple plant labels, refreshed status notification and on-screen information popovers. No runtime exceptions; live SAP writes blocked.
- DMR 2007260058 remains Uncertain in the live app records; no SAP outcome was guessed, no real user assignments or receipt records were changed. A checked SAP outcome must be recorded by an administrator before eligible posting can resume. Live SAP acceptance remains unverified; publish frontend to use changes live.
- Exact changed files: src/pages/admin/UsersTab.tsx; src/lib/userPlantRoles.ts; src/lib/userPlantRoles.test.ts; src/test/userPlantRoles.test.tsx; src/components/ReceiptPostingPanel.tsx; src/test/receiptPostingRefresh.test.tsx; src/components/InfoIcon.tsx; src/lib/AGENTS.md; roadmap.md.

# Posted GRN cancellation and clear information
- [x] Add confirmed cancellation using the configured service-matched SAP action and preserve verification/repost guards.
- [x] Clarify check, refresh, recorded outcome, approval status and history with information icons.
- [x] 116 focused tests passed; signed-in intercepted desktop/mobile checks passed for confirmation/no-write dismissal, reversal readback, rejection, uncertain outcomes, verification failure, permission denial, ambiguous service actions, refresh and reopening without repost. Preview build OK; no runtime errors or live SAP writes.
- Live SAP cancellation acceptance remains unverified; publish the frontend before using the new action. Refresh information accurately notes that existing eligible automatic posting may resume on refresh.
- Changed files: GrnCancellationButton, PostedGrnCancelButton, InfoIcon, MessageInfo, ReceiptApprovalPanel, ReceiptPostingPanel, grnCancellation, postedGrnCancellation and its tests, src/lib/AGENTS.md, roadmap.md and the archived approved plan.

# Automatic GRN print form after final approval
- [x] Reuse verified DMR details and exact submitted values to open the shared print form only after a newly successful automatic GRN post.
- [x] Keep print/history failures separate from SAP success, ignore stale completion, and preserve read-only Print/Close and All DMR reprint.
- [x] 78 focused tests passed. Signed-in intercepted desktop/mobile checks verified final approval, intermediate-level no-print, actual returned document/year, exact dates/quantities/storage, one Print invocation, Close, status refresh and reopen without repost. SAP rejection and missing document blocked preview; SES did not open a GRN form. Zero runtime errors; preview build OK.
- No live SAP writes, database changes, or hierarchy changes. Live SAP acceptance remains unverified; publish the frontend before using the updated approval print flow.
- Changed files: src/components/ReceiptPostingPanel.tsx, src/lib/approvalGrnReceipt.ts, src/lib/approvalGrnReceipt.test.ts, src/lib/sapPostingTransport.ts, src/lib/sapPostingTransport.test.ts, src/lib/AGENTS.md, roadmap.md, and the archived approved plan.

# Automatic posting for all plants and receipt types
- [x] Generalize automatic preparation to the configured GRN/SES target for DMR, DSR, and DER, old and new.
- [x] Adopt current automatic settings for safely prepared manual requests; retain final approval, authorization, cancellation and duplicate guards.
- [x] 116 focused tests passed. Signed-in intercepted browser checks covered four plants, DMR/DSR/DER, old/new receipts, GRN/SES, manual preparation adoption, missing SES date, uncertain blocking, returned-document readback, refresh/reopen without repost, and All DMR cross-tab automatic refresh; desktop/mobile screenshots verified, zero runtime errors. Current preview build OK.
- No SAP endpoints, middleware, hierarchies, real permissions, or database functions were changed. Live SAP acceptance remains unverified; publish the frontend before using these changes. Automatic posting remains approval-panel driven, not an unattended background service. SES needs its user-selected shared PerformanceDate; existing Service Entry preparation preserves it before final approval.
- Changed files: src/lib/approvalSapPosting.ts, src/lib/approvalSapPosting.test.ts, src/lib/sesPostRequest.ts, src/lib/AGENTS.md, src/components/ReceiptPostingPanel.tsx, src/test/sesGateSelection.test.tsx, roadmap.md, and the archived approved plan.

# Existing DMR registration and clear information icons
- [x] Add admin-only preview/confirmed registration of verified current SAP receipts missing app types; preserve known types and history.
- [x] Show short approval/plant/registration warnings with clickable details; refresh registered types and retain approval guards.
- [x] Tested actual migration in disposable PostgreSQL (classification, known types, audit, duplicate/stale/expired previews and denied access); isolated server handler checked complete paginated cookie-free reads and denied/failed input. Signed-in desktop/mobile intercepted checks verified missing-type details, confirmed registration, DMR readback, DSR preservation and enabled submission, with no runtime errors or SAP writes. Deployed endpoint checks: anonymous 401, invalid input 400, direct browser RPC 403. Temporary test profile/role removed. No real receipts registered. Live end-to-end SAP registration acceptance remains unverified; frontend requires publishing.

# DMR-sourced approval plants
- [x] Share complete configured DMR plant extraction, ID mapping, hierarchy/filter/assignment choices and DMR-specific submission selection.
- [x] Add server-authorized registration and actor-bound SAP plant verification without changing SAP writes or existing plant relationships.
- [x] 105 focused tests passed; seven isolated server-handler checks passed. Signed-in desktop/mobile checks verified later-page plants, existing hierarchy ID mapping, one actual approval persisted/read back as Pending for its DMR plant, wrong-plant rejection, direct binding/sync denial, duplicate-submit hiding, controlled sync/assignment refresh and failed-read retry. Preview build OK; test records removed; no live SAP writes or real plant/hierarchy changes.
- Live SAP acceptance of server plant synchronization/submission is unverified. Server verification requires a public HTTPS middleware URL; existing SAP write routing is unchanged. Publish the frontend with the deployed verification function before using the updated submission flow on the public app.
- Exact changed files: src/lib/dmrPlants.ts, src/lib/dmrPlants.test.ts, src/lib/dmrPlantCommands.ts, src/lib/receiptApprovals.ts, src/lib/receiptApprovals.test.ts, src/lib/AGENTS.md; src/hooks/useDmrPlants.ts; src/components/DmrPlantSourceStatus.tsx, src/components/ReceiptApprovalPanel.tsx; src/pages/Approvals.tsx, src/pages/admin/ApprovalHierarchyTab.tsx, src/pages/admin/UsersTab.tsx; supabase/functions/_shared/dmrPlants.ts, supabase/functions/dmr-plants/index.ts; drizzle/migrations/0016_verified_dmr_plant_selection.sql and generated meta/0016_snapshot.json, meta/_journal.json; generated src/integrations/supabase/types.ts; roadmap.md; .lovable/plan.md archived to .lovable/plan/use-dmr-plants-across-approval-dropdowns-2026-12-08.md.

# Cancelled GRN reposting
- [x] Add server-verified cancellation recovery, manual repost eligibility and fresh approval-round submission without changing SAP contracts or hierarchy settings.
- [x] 114 focused tests passed. Signed-in desktop/mobile isolated checks verified exact reversal matching, old-round preparation/automatic blocking, fresh round 2, one final-approved SAP request, returned-document readback, archived original request/documents, no repost on reopening, and one manual Create GRN repost. All SAP writes were intercepted; fixtures removed. Deployed checks returned 401 signed-out and 400 invalid-input; authenticated direct cancellation transition was denied. Preview build OK.
- [x] DMR 2007260084 and its hierarchy remain unchanged; the user must select Verify cancellation for reposting before manual posting or fresh submission. Current connection is HTTPS, but live SAP verification/acceptance is not tested. Relative middleware URLs require a server-reachable public HTTPS connection for verification; existing SAP write routing is unchanged.
- Changed files: src/components/GrnCancellationButton.tsx, ReceiptApprovalPanel.tsx, ReceiptPostingPanel.tsx; src/pages/GRNCreate.tsx; src/lib/grnCancellation.ts, grnCancellation.test.ts, receiptApprovals.ts, receiptApprovals.test.ts, receiptPosting.ts, receiptPosting.test.ts, approvalGrnPosting.ts, approvalGrnPosting.test.ts, sapPostingTransport.test.ts, AGENTS.md; supabase/functions/_shared/grnCancellation.ts; supabase/functions/verify-grn-cancellation/index.ts; drizzle/migrations/0013_verified_grn_cancellation_reposting.sql, 0014_guard_cancelled_grn_automatic_claim.sql, 0015_require_new_round_before_automatic_repreparation.sql and generated journal/snapshots; generated src/integrations/supabase/types.ts; roadmap.md; archived approved plan.

# ALL DMR GRN reprint
- [x] Add a read-only Reprint GRN action using the configured SAP material-document lookup and matching saved posting values; preserve existing Print DMR and SAP contracts.
- [x] 37 focused tests passed; signed-in desktop/phone intercepted checks verified real-response document matching, posting date, submitted quantities/storage, SAP lookup failure, one Print invocation and no SAP posting from Print/Close. Preview build OK; no live SAP writes or database/settings changes. Live SAP acceptance not verified. Missing/ambiguous documents and mismatched item counts block reprint.
- Changed files: src/pages/SapGateEntries.tsx; src/components/GrnReprintButton.tsx; src/lib/grnReprint.ts; src/lib/grnReprint.test.ts; src/lib/AGENTS.md; roadmap.md.

# GRN DMR received posting date
- [x] Map Posting Date from selected DMR Received Date; preserve invoice Document Date, exact JSON and SES.
- [x] 116 focused tests passed; signed-in desktop/phone selection and one intercepted post each confirmed ReceivedDate and invoice date, with no runtime errors or live SAP writes. Preview build OK. Full suite: 441 passed, two unrelated SES tests failed and reproduced independently; SES code unchanged. No database or saved settings changes.

# Selected security fixes
- [x] Remove the public administrator bootstrap and source-embedded password; existing accounts remain unchanged.
- [ ] Confirm restrictions before changing access grants and SAP connection requirements.
- [ ] Fix and test the selected access policies, privilege escalation paths and middleware guards after confirmation.
- [x] Deploy administrator bootstrap removal; two regression tests passed and deployed anonymous/signed-in requests returned 401/410. Marked only that selected finding fixed; preview build OK.
- [ ] Remaining 11 selected findings await confirmation for access/connection restrictions and existing administrator password rotation by the account owner; no database, SAP or existing account changes made.

# Concise SAP alerts
- [x] Show HTTP status and original SAP error code/message without raw JSON; keep retry safety and successful document identifiers.
- [x] 438 regression tests passed in 54 files; signed-in desktop/phone intercepted HTTP 400 verified the three requested details, no raw diagnostics, retained DMR and exactly one intercepted request. Preview build OK; no live SAP writes, database or middleware changes.

# SAP posting response and DMR 2007260067
- [x] Show returned SAP status/body in SweetAlert for GRN posting, cancellation and approval posting; preserve duplicate protection and redact credential properties.
- [x] Verified live SAP GateStatus blank and specific material-document read empty for 2007260067; recorded authorized reconciliation through existing review controls to NeedsPreparation with verification note. No live SAP writes or schema changes.
- [x] 432 tests passed in 54 files; signed-in desktop/phone intercepted HTTP 400 verified full SAP code/target/nested diagnostics, safe text rendering, retained DMR and exactly one request. Preview build OK. Live DMR invoice date is 2026-12-11 and quantities are 400/600; no values changed.

# GRN current date and invoice-only values
- [x] Apply the user's clarification that DeliveryNote means Invoice No, with invoice-only document date, current local posting date and dynamic selected item data.
- [x] 430 tests passed in 54 files, including midnight rollover, stale preparation/automatic reservation blocking and invoice-only mapping. Signed-in desktop/phone checks verified DMR prefill, missing invoice/receiver blocking, Prepare, one intercepted single-item Post and one intercepted two-item Post with the exact seven fields, result/reset and no runtime errors. Preview build OK; no live SAP writes, schema or saved configuration changes.

# Correct configured GRN JSON by line count
- [x] Correct the two verified old templates through the existing settings refresh, using the supplied single/multiple seven-field examples and preserving custom settings.
- [x] 416 tests passed in 53 files; real signed-in single/multiple settings saved/reloaded and confirmed in Cloud. Desktop/phone Check, Prepare and one intercepted Post per template verified all seven fields, fractional quantities, returned receipt and reset; no runtime errors. Build OK; no live SAP writes or schema changes. Changed files: grnPostConfig.ts, grnPostConfig.test.ts, grnRequest.test.ts, roadmap.md and the archived plan. Live SAP acceptance remains unverified.

# Create DMR SAP field mappings
- [x] Extend explicit header/item mappings verified against the configured SAP XML metadata, excluding generated IDs/audit/status/unsupported fields; preserve endpoints and unrelated actions.
- [x] 412 tests passed in 53 files (65 focused tests); signed-in desktop/phone intercepted Create → All DMR → Change/Display verified invoice, ROAD transport, LR, weights, charges and totals with one request and no runtime errors. Build OK; all SAP/database writes intercepted. No schema or saved configuration changes; live SAP persistence remains unverified. Report files and limitations in chat.

# Material-document posting payload
- [x] Add seven-field GRN request and shared Check/Post validation; preserve custom JSON, SAP endpoints, cancellation and SES.
- [x] 402 regression tests passed in 52 files; final 20 posting-screen tests passed. Signed-in test-user desktop/phone checks verified receiver validation, exact seven-field preparation and one intercepted SAP POST, claim/finish, returned document and fresh reset; no runtime errors. No schema changes; request metadata refreshed through existing settings, custom JSON and URLs preserved. Live SAP acceptance remains unverified.

# Saved DMR header consistency
- [x] Compare actual Create fields and returned All DMR data; keep SAP contracts unchanged.
- [x] Share Create header grouping and returned-value mappings in Change and real read-only Display; preserve update eligibility and item behavior.
- [x] Full regression suite: 384 tests passed; live saved Gate and desktop/phone views verified. Final save/readback check intercepted SAP and history writes. An earlier interception missed one SAP PATCH; its three changed values were restored and verified, with no receipt-history insertion. Report files and limitations in chat.

# M7 — GRN, cancellation and print
- [x] Simplify GRN item review with optional full details; existing cancellation endpoint/body, confirmation, success reset and history unchanged.
- [x] Add classified posted DMR printing from All DMR using the existing paper/snapshot helpers; real All receipts, GRN pending, GRN posted and Cancelled reports reuse the live SAP table, filters, history and PDF/Excel exports. DSR print format deferred; no schema, authentication, middleware or SAP contract changes.
- [x] 359 tests passed in 50 files; signed-in desktop/phone checks verified compact/full review, posted-only DMR printing, single Print invocation, close without writes, DSR/cancelled exclusion, real filtered PDF/XLSX contents, cancellation No/one exact confirmed request/reset and no runtime errors. One-page A4 print checked; all SAP responses intercepted and temporary metadata removed. Report in chat only; stop at M7.

# M6 — SAP posting orchestration
- [x] Add plant/type manual/automatic posting settings and prepared requests using existing SAP methods; two additive migrations, atomic shared reservations, fresh SAP duplicate checks and uncertain-outcome review; defaults preserve manual screens. User confirmed final approval as the automatic trigger.
- [x] 354 tests passed in 49 files; signed-in desktop/phone verified saved settings, final-approval GRN/SES dispatch, manual confirmation, exact requests/readback, concurrent reservations, existing SAP documents, uncertain failures, stale bodies/tokens, rejection/resubmission/edit invalidation and denied anonymous/direct writes. All SAP writes intercepted, temporary fixtures removed; preview build OK. Automatic dispatch runs in the open approval review, not a browser-independent background worker. Report in chat only; stop at M6.

# M5 — Approval engine
- [x] Add plant/type sequential role hierarchy, submit/approve/reject/resubmit and immutable decision history, separate from SAP statuses and writes; two additive migrations, existing users/plants/roles/permissions reused.
- [x] 332 tests passed in 47 files; signed-in desktop/phone verified configuration, submission, sequential decisions, rejection/resubmission, persisted six-event history and filters. Real action checks verified stale/concurrent requests, current role/plant, inactive roles, approval permission, submitter ownership and denied anonymous/direct writes. Intercepted SAP reads only, no live SAP writes; temporary test data removed. Report in chat only and stop at M5.

# M4 — Receipt worklist
- [x] Add app receipt types/history, SAP-status filters and edit controls without changing SAP contracts; three additive migrations with authenticated grants and append-only history policies.
- [x] 318 tests passed in 46 files; signed-in desktop/phone verified saved app metadata readback, combined filters, Unknown and edit locks/history with intercepted SAP reads. No live SAP writes; test metadata removed. Report in chat only; stop at M4.

# M3 — OCR and SAP validation
- [x] Reuse OCR for DMR/DSR/DER and compare available SAP PO references without changing contracts; missing/ambiguous comparisons remain unverified, confirmed mismatches and excess quantities block saving, and invoice quantities/amounts are preserved.
- [x] All 303 frontend tests passed in 43 files (30 M3 tests); signed-in 1111px/390px flows verified three OCR uploads and four intercepted posts each, correction guards, identical requests, rejection retention and successful navigation. Preview build OK, no runtime errors; no live SAP/OCR or database writes. Report in chat only; stop at M3.

# M2 — Dynamic receipt forms
- [x] Add DMR/DSR/DER selection with confirmed reset and independent form sessions, preserving existing fields and SAP contracts.
- [x] All 273 frontend tests passed in 41 files (22 new M2 tests); signed-in 1111px/390px checks verified Cancel/confirm switching, configured PO hydration, rejection retention, success navigation and identical DMR/DSR/DER requests. Eight intercepted posts, no live SAP or database writes; preview build OK. Completion report lists exact changed files and verification limits. M2 only; no subsequent milestone started.

# Connect Post SES to SAP
- [x] Add the configured Post SES action, shared line-item Performance Date and exact two-field request with confirmation and preserved failures.
- [x] Show returned SES/material-document results, reset and reload DMRs after success. All 38 focused SES/GRN tests passed, then 20 final SES tests passed; signed-in desktop/phone intercepted checks verified missing-date guidance, synchronized dates, No, exactly one exact request, result details, fresh reset and updated DMR status. Preview build OK; no live SAP writes.

# Service Entry action controls
- [x] Rename Editing Status to Action; add disabled Post SES/Cancel SES and confirmed Reset, hiding Create for selected DMRs without SAP writes.
- [x] Verified signed-in desktop/phone PO search, selected-DMR table, Edit/Display data, action retention, declined/confirmed Reset and Create visibility using intercepted reads; no SAP writes or browser errors. Focused SES/GRN tests passed.

# Rename Gate ID to DMR No on GRN and Service Entry
- [x] Rename only the requested visible labels and messages; preserve saved API names, SAP identifiers and all other screens.
- [x] All 42 focused tests passed; signed-in desktop/phone checks verified one/multiple/empty counts, automatic GRN selection with loaded data, Service Entry list wording and confirmation details. Preview build OK; no runtime errors or SAP writes.

# GRN single-Gate automatic selection
- [x] Filter PO search results and automatically load the only distinct Gate; preserve multiple-Gate selection and existing SAP contracts.
- [x] All 76 focused tests passed. Signed-in live desktop/phone checks verified PO 410000810 automatically selects Gate 2008260014, loads its quantity/header/status and clears correctly; no runtime errors or SAP writes. Preview build OK.

# Service Entry selected DMR opens entry form
- [x] Replace the standalone selected Gate details with a list draft and Edit/Display actions opening mapped header/items; preserve existing sheets and SAP write behavior.
- [x] All 20 focused tests passed; signed-in 1270px/390px checks with intercepted reads verified PO search, selected list draft, read-only Display, editable opening, Create prefill, three items and Clear. Preview build OK; no live SAP or settings writes.

# All DMR refresh after successful GRN cancellation
- [x] Share the successful posting/cancellation reset and reload the configured All DMR reader after cancellation.
- [x] All 62 focused tests passed; signed-in 1092px/390px checks verified immediate cancellation reset, exactly one All DMR reload, default tabs/scroll, no receipt and updated Gate status. Rejection/No preserved data without refresh; preview build OK; no live SAP or settings writes.

# Fresh GRN screen after successful posting
- [x] Clear immediately, restore default tabs/scroll, remount Gate search and reload Gate IDs while preserving the receipt and saved settings.
- [x] All 59 focused tests passed; signed-in 1092px/390px intercepted posting checks verified immediate clearing, default tabs/scroll, receipt Print/Cancel and refreshed GR POSTED status. Rejection/No retention and stale lookup protection passed; preview build OK; no live SAP writes or settings changes.

# Respect saved GRN request fields
- [x] Omit Serials when absent from the selected template; retain all-item location mapping and opt-in entered/blank serial behavior with screenshot-specific tests.
- [x] Confirmed actual saved Cloud templates match both screenshots; signed-in save/reload and one-/four-item intercepted posting checks passed, preserving edits on rejection. All 64 focused tests passed; preview build OK; no live SAP or Cloud writes in browser verification.
- [x] Investigated rejection read-only: local middleware health responds but supplies no version; SAP metadata response is not XML, so the action contract and exact SAP rejection cause remain unverified. No middleware or deployment changes made.

# Service Entry all Gates and selected data
- [x] Load all configured Gates including posted ones, filter by exact PO, display selected header/items and prefill new sheets without changing existing sheets.
- [x] All 23 focused tests passed; signed-in desktop/phone checks using intercepted SAP reads verified all Gates, keyboard PO filtering, selected fields/items, new-sheet prefilling and Clear. Preview build OK; no live SAP writes.

# Service Entry main-screen PO search placement
- [x] Move PO Search into main Filters, place Selection beside Filters and restore the full-width New/Edit form.
- [x] All 27 focused tests passed; signed-in desktop/phone checks verified side-by-side/stacked Filters and Selection, search/status, empty/error results, both Clear scopes, Go PO filtering, New/Back and unchanged saved PO/quantity 100. Date-range fields remain fully visible. Preview build OK; no live SAP writes.

# Service Entry PO search and Selection
- [x] Add PO search and matching Gate Selection/status with configured reads; preserve Service Entry items and save actions.
- [x] All 50 focused tests passed; signed-in desktop/phone checks verified search, unique Gates, status, Clear, empty/error states, read-only/edit modes and preserved quantity 100 with no Service Entry writes or overflow. Shared GRN success/failure/receipt flows also passed with intercepted writes only; preview build OK, no live SAP writes.

# Create DMR equal-column alignment
- [x] Use equal four-column header rows, align LR/vehicle fields with adjacent rows, and split PO input/Enter into three/one parts inside its column; preserve the existing right-side totals widths.
- [x] All 24 focused tests passed; signed-in checks at 1092px, 1600px and 390px verified equal column edges across PO/invoice/LR rows, PO three/one tracks, click/keyboard lookup with leading zeros, independent single-line date/time selections and unchanged 200px/300px totals. Bounded vehicle popovers so mouse confirmation remains reachable on short screens. Preview build OK; no live SAP writes.
- [x] Read Create DMR header/extra/totals layouts, field grouping, PO-only lookup and the vehicle picker’s sole screen usage; corrected only the requested header presentation and preserved other screens, saved settings and existing records.

# Complete GRN item requests
- [x] Map every actual item in automatic requests, use entered serials or quoted-space blanks, preserve templates and map submitted receipt storage correctly.
- [x] All 69 focused tests passed; signed-in desktop/phone intercepted requests contained four locations and entered/blank serials; Check/No sent no writes, rejected posts retained edits, and receipt Print/Cancel sent no extra writes. Preview build OK; no live SAP writes or settings/settled-record changes.
- [x] Checked rule across Create GRN Post and Check, automatic/legacy/screen payload helpers, receipt snapshot/Print/Cancel, settings editor/import/refresh, post hook and generic middleware forwarding. Automatic mapping and receipt prefix resolution corrected; other paths preserve their contracts. Repository search found no separate background or database GRN item-list writer.

# GRN receipt after posting
- [x] Add a reference-matched receipt with handwritten field/signature changes and Print/Cancel controls; preserve actual request/results before success reset.
- [x] All 50 focused tests passed; signed-in intercepted success/failure/Display/reversal checks verified preview after reset, one Print invocation, Cancel without another write, failure retention and phone controls. Inspected single-page and all six long-form A4 pages; corrected clipped right borders, confirmed repeated headings, intact signatures and no app controls. Preview build OK; no live SAP writes.

# Single-line vehicle date and time
- [x] Display left-side icon, dd-mm-yyyy date and minute-only time on one line; use an interactive Shadcn calendar with time selection and preserve separate SAP values.
- [x] All 24 focused tests passed; signed-in checks at 1092px, 1600px and 390px confirmed single-line icon/date/time, dd-mm-yyyy dates, interactive calendar and minute-time selection, independent clearing, unchanged values on reopening, right-side desktop totals and no overflow/runtime errors. Preview build OK; no live SAP writes.

# Adjacent vehicle pickers with minute-only times
- [x] Put LR Number, LR Date, Vehicle Report and Vehicle Release together; use compact controls with left-side icons and minute-only display/selection while retaining unedited source seconds.
- [x] All 22 focused tests passed; signed-in checks at 1092px, 1600px and 390px confirmed aligned adjacent controls, left-side icons, minute-only popups, independent clearing, right-side desktop totals and no overflow/runtime errors. Preview build OK; no live SAP writes.

# Vehicle pickers in column 4
- [x] Align both vehicle pickers in column 4 on separate desktop rows with compact readable selections.
- [x] All 22 focused tests passed; signed-in checks at 1092px, 1600px and phone widths confirmed fourth-column alignment on separate rows, readable compact values, independent editing/clearing, retained seconds, bounded popups and no overflow/runtime errors. Preview build OK; no live SAP writes.

# Combined vehicle date-and-time pickers
- [x] Combine Vehicle Report and Vehicle Release inputs while retaining separate configured values and existing layout.
- [x] All 22 focused tests passed; signed-in desktop/phone checks confirmed two combined pickers, seconds retained, independent editing/clearing, right-side desktop totals, no overflow or runtime errors, and preview build OK. No live SAP writes.

# PO input and adjacent Enter
- [x] Remove the dropdown and New DMR-only OBD popup wiring; Enter uses PO only beside the input.
- [x] All 13 focused tests passed; signed-in desktop/phone checks confirmed Enter beside the input, preserved leading-zero PO numbers, click/keyboard line loading, not-found/error retention and no OBD requests or popup. Preview build OK; no live SAP writes.

# New DMR four-column rows and right-side totals
- [x] Move Vehicle Release Date and Time to the next row and restore vertically stacked invoice/tax totals on the right.
- [x] All 10 existing form/payload tests passed; signed-in desktop/phone checks confirmed row order, right-side desktop totals, stacked phone totals, and retained release date/time, weights and PO identifiers with no page overflow or runtime errors. No live SAP writes.

# New DMR Entry arrangement and invoice PO lookup
- [x] Arrange the eight requested rows, remove the separate PO card, and keep whole-DMR weights out of duplicate item inputs.
- [x] Transfer scanned PO identifiers into the row-2 lookup, preserve PO/OBD actions, and retain configured SAP write mappings.
- [x] All 180 tests and preview build passed. Signed-in desktop/phone checks verified eight rows, readable PO input, whole-DMR weights, PO/OBD lookup and empty-result retention. Uploaded a synthetic invoice through intercepted OCR: scanned PO preserved leading zeros, Enter loaded PO items and retained invoice/weights, and an intercepted SAP rejection retained values. No live SAP writes or real AI extraction calls.
- [x] Document weights now map to metadata-verified SAP header properties through the Create DMR update above. GST has no property in the configured GateHeader metadata and remains unsent; adding it requires a SAP-supported field.
- Changed files: `src/pages/DMRNew.tsx`, `src/pages/OCRCapture.tsx`, `src/lib/dmrEntryForm.ts`, `src/lib/dmrEntryForm.test.ts`, `AGENTS.md`, `roadmap.md`, and the approved plan archived as `.lovable/plan/new-dmr-entry-field-arrangement-and-po-lookup-2026-12-03.md` (replacing `.lovable/plan.md`).

# PO count placement and readable search text
- [x] Move counts/update time immediately left of search on desktop and make typed PO numbers use the readable foreground color.
- [x] All 11 focused tests and preview build passed; signed-in live checks on desktop/phone verified counts beside search, dark readable numbers in light appearance, light text in dark appearance, focus/blur, matching/unmatched searches, and Clear restoring all 38 POs. No SAP writes.

# All Po List
- [x] Add the configured eligible-item GET, PO grouping/count helpers, and read-only page below All Mat Doc.
- [x] All 173 tests and preview build passed; signed-in desktop/phone checks with the uploaded sample verified pagination, PO/Gate counts, expandable details, search/Clear, empty/error/Retry and visible phone counts. No live SAP reads or writes were performed for verification.

# Clear/status visibility and matching card headers
- [x] Move readable Clear beside DMR Status and leave blank SAP statuses empty.
- [x] Match titled card headers across screens to the Document Header gradient without recoloring bodies.
- [x] All 161 tests and preview build passed; signed-in desktop/phone checks verified Clear rest/hover/focus, blank status, PO-search-only Clear/reset, and Dashboard, DMR, GRN, material documents, OCR, LLM, API settings, and monitor headers. Dark contrast checked; no SAP writes.

# Selected DMR status in Create GRN
- [x] Show the selected header's unchanged status in Selection using existing DMR colors, including cached/fallback reads and blank values.
- [x] 40 focused tests and preview build passed. Signed-in desktop/phone checks verified cached/fallback status, GR POSTED/SES POSTED/CANCELLED/custom/blank values, switching, loading/failure, Clear/Reset, and PO changes without SAP writes. Live Gate 2007260011 returned no header status and displayed Not available.

# PO Search → Gate ID Selection
- [x] Register the configured GET and show only unique PO-related Gates without populating items on search.
- [x] Restore complete defaults on Clear/Reset and implement read-only Check validation.
- [x] Signed-in live PO 410000750 returned Gate 2007260011 once; desktop/phone selection, Check, Clear, Reset, missing-cache Gate recovery, and simulated empty/error paths passed without SAP writes. Regression tests and preview status checked before saving.

# Create GRN field visibility and Cancel display
- [x] Keep Reference, PO Number, and Item visible after Gate ID selection.
- [x] Show 102 for Cancel and restore 101 for Goods Receipt/reset; 29 focused tests and preview build passed. Signed-in temporary test-user checks with simulated SAP reads verified selection/switch/clear, Display guards, reset, and desktop/phone layouts without SAP writes. Temporary profile/access removed.

# Simple GRN posting confirmation
- [x] Show only Gate ID and line item count, with Yes/No buttons; retain existing payload and result handling.
- [x] Verified signed-in single/multiple requests and No preserving edits at desktop/phone sizes with intercepted writes; 25 focused tests and preview build passed.

# GRN payload selection by line count
- [x] Add separate single/multiple JSON editors, import and validation with preserved settings.
- [x] Automatically select unchanged saved JSON by actual line count; block empty items and show selected request.
- [x] All 136 frontend tests and preview build passed; signed-in desktop/phone checks verified separate save/reload, invalid JSON blocking, exact one/two/three-line selection, empty placeholder blocking, 10/20 file import, preserved single JSON, Display guards and unchanged cancellation with intercepted settings/SAP writes. No live settings changes or SAP writes.

# Exact configured GRN request
- [x] Save/import configured request JSON and preserve it through settings refresh.
- [x] Send configured JSON unchanged with payload confirmation; keep screen-mode and write guards.
- [x] All 126 frontend tests and preview build passed; signed-in settings save/reload, invalid JSON rejection, file import, exact 1 and 10/20 payloads, Display blocking, cancellation and desktop/phone confirmation verified with intercepted settings/SAP writes. No live SAP writes or live settings changes.

# DMR quantity entry
- [x] Remove quantity steppers and prevent negative entry in Create/Change DMR and the shared All DMR editor; allow zero and decimals.
- [x] All 108 tests and preview build passed. Signed-in intercepted Create/Change DMR verified zero/decimal payloads, update Quantity + Unit pairing, no steppers or negative entry, prefilled-negative submit blocking and red-field correction at desktop/phone sizes. No live SAP writes.

# Optional GRN serial numbers
- [x] Remove serial mandatory validation and use the supplied quoted-space placeholder for blank item serials.
- [x] All 19 focused tests and preview build passed; signed-in intercepted blank/mixed payloads matched exactly, confirmation remained available and errors preserved edits. No live SAP writes.

# Admin Module and dynamic LLM Settings
- [x] Group SAP Module, User Management, and LLM Settings under Admin Module without losing Sync Monitor or existing permissions.
- [x] Add provider-specific OCR models, secure client-key management, extraction instructions, and confidence review settings.
- [x] Route OCR through managed Lovable AI or the selected client provider and verify security, responsive screens, and intercepted extraction flows. All 95 frontend and 11 backend tests passed; live settings/model checks and mocked key/OCR flows passed without real provider extraction or SAP writes.

# Matching radiant save, submit, and export buttons
## Updated All Mat Doc URL
- [x] Update the all-document default and safe saved-setting refresh independently of specific-document settings.
- [x] All 17 focused material-document tests passed, including exact URL and preservation checks.
- [x] Saved Cloud address confirmed; signed-in All Mat Doc loaded 80 real SAP rows using the exact new GET path without a Gate ID filter. Preview build OK; no SAP writes.

## Updated specific material-document URL
- [x] Update the specific-read default and safe saved-setting refresh without changing All Mat Doc.
- [x] All 15 focused tests passed; saved Cloud address confirmed; a temporary signed-in test account loaded six real SAP rows for Gate 2008260002. Exact-target intercepted check and preview build passed without SAP writes.

- [x] Confirm application-wide scope and identical Download PDF-style emphasis.
- [x] Apply shared soft radiant green styling without changing upload, cancel, or sign-in treatments.
- [x] Verify signed-in DMR, GRN, SES and administration actions, real PDF/Excel/JSON downloads, mobile/light/dark and reduced-motion states; all 76 tests and preview build passed without SAP writes.

# Coordinated file buttons and shared hover
- [x] Add light-green PDF, green Excel, and navy upload/import variants.
- [x] Use the same left-to-right fill animation for every action button, including New DMR Entry and file actions.
- [x] Verify All DMR, OCR, New DMR Entry, responsive/dark states, and real downloads without SAP writes.

# Clear buttons across all screens
- [x] Fix shared regular and file-action contrast for rest, hover, focus, pressed, and disabled states.
- [x] Clean up conflicting screen-specific styles and unclear icon-only controls.
- [x] Add the All DMR PDF selection hint and verify real exports, responsive layouts, dark mode, keyboard focus, and reduced motion.

# Revised material-document posting payload
## Application-wide action styling
- [x] Add semantic gradient buttons, logo-teal Sign in hover, shared tab/input/navigation polish, and explicit confirmation colors without changing workflows.
- [x] All 76 tests passed; verified Sign in hover/keyboard focus and reduced motion, signed-in DMR/GRN controls, reset/cancel/delete confirmations, SES draft buttons, approvals and tracker exports. Desktop/phone and light/dark appearances checked; preview build OK and no live writes sent.

## Clearer All DMR status presentation
- [x] Strengthen scoped row gradients and add highlighted GateStatus badges with icons and row accents.
- [x] All 76 tests passed; signed-in real SAP rows and simulated status variants verified on desktop/phone, including selection, scrolling, light/dark appearances and unchanged item popups. Preview build OK; no SAP writes.

- [x] Send only PostingDate, StorageLocations and Serials; current prefixes use actual SAP item numbers (10, 20, 30), verified by exact payload tests and a signed-in intercepted post.
- [x] Align the saved posting contract and remove the single-row PO validation; saved Cloud fields verified.
- [x] All 17 focused tests passed; intercepted signed-in submissions match both exact examples, missing serials block posting, failure preserves edits, and original SAP item IDs remain unchanged. No live SAP writes.

# Material-document viewing choices
- [x] Add exclusive viewing choices, dynamic titles, and mode-specific fetching.
- [x] Update the specific-read host and add reversal fields.
- [x] Add approved-origin GET routing and middleware setup instructions.
- [x] Verify mode flows and the attached response on desktop/phone using intercepted SAP responses; all 73 frontend tests and origin-validation tests passed, preview build OK.
- [x] Enable live specific reads: the updated primary-host `/srvd_a2x/` endpoint returned six real rows for Gate 2008260002 on 2026-12-01; the previous alternate-host rejection no longer blocks this view.

## All Mat Doc
- [x] Add the GRN menu entry, live read screen, and non-destructive API defaults.
- [x] Add safe Gate ID filtering, pagination, search, and item identities.
- [x] Run tests and signed-in desktop/mobile checks (all 69 tests passed; screen flows verified using simulated SAP responses; preview build OK).
- [x] Attempt read-only live SAP verification; no SAP writes. Both API definitions are saved in Cloud.
- [x] Explain the SAP rejection in plain language after the user requested clarification.
- [x] Load real All Mat Doc results: the newly supplied `/srvd_a2x/` endpoint loaded 80 real SAP rows in the signed-in preview on 2026-12-01.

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

## Clear result popups
- [x] Separate Gate ID, material document/year, cancellation reference, and SES into labelled SweetAlert lines; use the same details for DMR updates and SES preview results.
- [x] All 13 focused tests passed; signed-in simulated post/cancel flows verified at 1092×557 and 390×844: labelled line order, multiple documents and SES, duplicate removal, successful reset, long-error wrapping and preserved edits. Preview build OK; no live SAP writes.

## All DMR GateStatus colors
- [x] Confirm live statuses and add scoped semantic gradients: GR POSTED green, SES POSTED blue, CANCELLED rose, unknown amber and blank neutral.
- [x] Verified real signed-in rows and simulated statuses at 1092×557 and 390×844, including hover, selection, blank/fallback values, dark mode and horizontal scrolling. All 19 relevant tests passed; preview build OK. No SAP writes.

## Filled fields and compact application styling
- [x] Apply filled-field teal gradients, animated action fills, and restrained card refinement.
- [x] Compact shared and spacious native tables; verified signed-in filled/cleared fields at desktop/phone sizes, light/dark appearances, Sign in fill progression and reduced motion. All 76 tests passed; preview build OK. No SAP writes; live All DMR rows were unavailable during this check.

## Bottom-only fields and reference button effects
- [x] Remove field side borders and replace regular button sweeps with isolated fill layers, preserving positioned icon controls.
- [x] Mark file-action buttons for semantic animated glow without changing click behavior.
- [x] All 76 regression tests passed; preview build OK. Verified signed-in DMR/GRN fields, fill progression/reversal, desktop/phone and light/dark glow, keyboard focus, simulated validation styling and reduced motion. Tracker XLSX download and OCR file selection/readback worked; no extraction or SAP writes. Sign-in password visibility and placement retained.

## Resting buttons and download feedback
- [x] Add subtle semantic resting backgrounds while preserving current fill and glow interactions.
- [x] Add shared preparing/success/error feedback to real All DMR, Tracker, and API-settings exports.
- [x] Verify actual downloads, repeat-click prevention, keyboard/reduced-motion states, and desktop/phone layouts.

## All DMR display and field clarity
- [x] Put Status first and format All DMR dates and exports as dd-mm-yyyy.
- [x] Improve SES Create-button contrast without changing its action.
- [x] Apply bottom-only focus, orange empty fields and red existing required-field errors across screens.
- [x] All 86 tests passed; automatic preview build OK. Signed-in live All DMR search and actual XLSX/PDF date readback passed. SES field transitions passed at desktop/phone sizes in light/dark; Create text contrast measured at least 4.84:1 at rest and 5.81:1 on hover. GRN, administration, API-settings and signed-out login validation and reduced-motion checks passed without live SAP writes.

## Dynamic GRN posting values
- [x] Line-count templates decide only which fields are sent and their numbering; posting date, document date, delivery note, receiver, storage locations, unloading points and quantities come from the screen/DMR, and a missing value blocks Check, Prepare and Post instead of sending the sample.
- [x] Selecting a DMR prefills document date from invoice date only, received by and unloading point from SAP.
- [x] 418 tests passed; signed-in preview check with simulated SAP sent one request with the screen/DMR values. Live SAP acceptance not verified.

## All DMR approval routing and automatic refresh
- [x] Route row Approve to the selected receipt in Approvals.
- [x] Prepare DMR-derived automatic GRN after final configured approval, retaining atomic duplicate protection.
- [x] Refresh approvals, posting details and relevant SAP screens automatically.
- [x] Run focused tests and signed-in workflow checks without live SAP writes.

Verification: 453 full-suite tests passed; 55 focused tests passed after adding three refresh tests. Signed-in two-level approval with a final approver lacking manual posting permission generated exactly one intercepted seven-field GRN request and persisted the Mat Doc. Another already-open All DMR tab refreshed automatically; reopen did not repost; desktop/mobile displayed the saved document. Server rejected unauthorized manual preparation, duplicate automatic prepare/claim, and stale approval. Test fixtures removed. No live SAP writes, SAP settings changes, middleware changes, or unrelated security fixes.
Refresh: local and same-browser-tab notifications are immediate; other signed-in clients detect changed approval/posting records through a shared ten-second visible-page read-only watcher, with focus refresh. Automatic dispatch remains in the approval panel, not an unattended server worker.
Database: narrowly extended existing automatic prepare authorization to the eligible final approver and kept same-round prepared requests idempotent; all existing tables/policies/contracts retained.
 
## All DMR action icons and tooltips
- [x] Use accessible icon-only Display, History, Approve and Reprint GRN actions, preserving Reports and SAP behavior.
- [x] Verified hover/keyboard tooltips, Display/Approve navigation, History dialog, reprint loading and desktop/mobile preview; 16 focused tests passed and preview build OK. Intercepted SAP reads confirmed Print/Close make no writes; no live SAP writes performed.

## All DMR three-dot actions
- [x] Place the four existing icons and tooltips in a three-dot panel without changing Reports, Print DMR or SAP behavior; keep pending reprint mounted when closed.
- [x] Verified opening via click/keyboard, outside/Escape dismissal, four tooltips, Display/Approve navigation, History and desktop/mobile reprinting. Closing during preparation preserved the read; successful preview closed the panel. 16 tests passed; preview build OK; no live SAP writes.

## All DMR approval request submission
- [x] Replace row approval navigation with submission-only window in All DMR; keep level decisions and SAP posting in Approvals.
- [x] 38 focused tests passed. Signed-in isolated request stayed in All DMR, handled failure/retry, persisted Pending level 1 in Approvals, blocked duplicate submission and exposed no decision/posting controls in submission mode. Two-level final approval produced exactly one intercepted SAP post and persisted its returned document. Test fixtures removed; no live SAP writes; preview build OK.
Changed files: src/pages/SapGateEntries.tsx; src/pages/Approvals.tsx; src/components/ReceiptApprovalPanel.tsx; src/components/ReceiptPostingPanel.tsx; src/hooks/useSapProxy.ts; src/hooks/useMaterialDocuments.ts; src/lib/sapPostingTransport.ts; src/lib/approvalGrnPosting.ts; src/lib/approvalGrnPosting.test.ts; src/lib/receiptUpdates.ts; src/lib/receiptUpdates.test.ts; src/lib/AGENTS.md; roadmap.md; drizzle/migrations/0011_allow_final_approver_automatic_grn_preparation.sql; drizzle/migrations/0012_preserve_original_posting_claim_branch.sql; generated drizzle/migrations/meta/_journal.json and 0011_snapshot.json/0012_snapshot.json.

## Repository deployment folder
- [x] Add Quality/Production environment templates, Nginx sites and reviewed systemd services without changing existing runtime configuration.
- [x] Document local backend keys, canonical migration prerequisites and server function requirements; do not duplicate Docker stacks or commit credentials.
- [x] Validate helper scripts (five offline tests and shell syntax checks passed) and prepare deployment files for commit; actual server rollout remains an operator action using existing backend configuration and private credentials.

# Multiple invoice photos
- [x] Remove the shown validation summary while preserving save checks.
- [x] Add + Upload / Take Photo, ordered previews and combined OCR for multiple originals.
- [x] Save all originals to one DMR with attachment-only recovery; verify tests and desktop/mobile flows.
- 53 focused regressions passed; signed-in test-account browser checks verified the + menu, repeated photo append, desktop/phone layouts, combined PDF OCR, one simulated SAP create, two real private originals, exact-byte downloads, and partial-link recovery after reload without repeating the successful link or SAP create. No runtime errors; all temporary test files, records and permissions removed.
- Physical phone camera launch requires an actual device check; browser tests verified the rear-camera input and repeated append behavior. Quality/Production requires frontend deployment with the updated lockfiles; no new database or middleware change.

# Permission card layout
- [x] Show module cards three across on wide screens and start every card closed for each role.
- [x] Verify collapsed default, expand/collapse, save read-back and desktop/tablet/phone layouts.

# Admin Module card position
- [x] Put the Admin Module card beside SAP Tracker instead of on a full-width row of its own.

# Navigation Plant label
- [x] Remove repeated code/name labels without changing plant selection or access.
- [x] Verify focused tests and selected/dropdown labels (17 tests passed; signed-in browser shows 2007 once in both).

# Checkbox multi-select list filters
- [x] Add shared checkbox dropdowns to User Management and All DMR without altering workspace scope or assignments.
- [x] Verify multiple choices, combined filters, clearing, exports and desktop/phone layouts (26 focused tests; signed-in User Management and simulated SAP All DMR browser checks passed, including 60-row Excel export and plant exclusion).

# Accessible opening screen
- [x] Redirect denied screen entry and workspace changes to an accessible screen without a Dashboard denial message; retain action guards and a neutral no-assigned-screens state.
- [x] Verify 27 focused tests and signed-in browser landing with isolated permission reads; no SAP or database writes.

# DMR/GRN and DSR/SES approval separation
- [x] Restrict DMR to GRN and DSR to SES in approval and hierarchy settings without changing DER or payload contracts.
- [x] Enforce target mapping in database preparation/claim and settings; preserve historical records.
- [x] Keep DSR cancellation informational only until its SAP action is supplied.
- [x] Run frontend/database and signed-in desktop/mobile checks; package deployment instructions.

# Auto post when SAP shows not posted
- [x] Save a clear SAP rejection as "Failed — not posted" (retryable); keep lost connections, timeouts, server errors and missing document numbers unconfirmed.
- [x] Let the final approver or a permitted poster release an unconfirmed attempt after the live SAP check shows no posting, with one confirmation, a two-minute wait and the unchanged pre-write SAP check; administrator Record SAP outcome unchanged.
- [x] Show the live result and "Open Approvals to post this receipt." in the view-only popup.
- 115 focused tests passed; the database update is applied in Lovable Cloud and confirmed present. Not exercised against a real SAP posting or in a signed-in browser. Production (192.168.1.40) needs the updated screens and database update 0036; until then a rejection keeps the previous lock.
- Open: receipts posted from Create GRN / Service Entry without an approval record have no popup to release an unconfirmed attempt.

# Create DMR PO values by material
- [x] Match invoice rows to Get PO Details by Material code and description; fill PO Quantity, Open Qty and Storage Location, pairing repeated materials with their PO items in order when counts are equal.
- Production (192.168.1.40) needs the updated screens deployed; no database change.

# OCR PO connection readiness
- [x] Wait for saved SAP connection settings before automatic or manual PO requests; cancel stale pending lookups and block failed settings reads.
- [x] Verify delayed settings, request headers, failure/retry and the running Create DMR screen using simulated SAP responses; no SAP writes.
- Production (192.168.1.40:8082) needs the updated screens deployed; server secret matching remains required.

# All DMR read-only display for every viewer
- [x] Share All DMR viewing access with the Display eye action and read-only detail page, retaining existing detail grants and plant/write safeguards.
- [x] 69 permission/receipt regressions passed; signed-in preview verified the Create DMR role's eye action, read-only details, direct reload and other-plant exclusion using simulated permissions and SAP responses, with no real grants changed or SAP writes. Build OK.
- [ ] Quality/Production rollout needs operator deployment of the updated frontend.

# Large Production invoice OCR and PO enrichment
- [x] Match complete invoice part numbers inside SAP PO descriptions with unique-item safety; preserve invoice amounts/order and fill PO-owned fields.
- [x] Reduce large OCR-only PDF payloads locally without changing original attachments or skipping pages; retain selected model and complete responses.
- [x] 67 OCR/receipt regressions passed. Signed-in browser verified automatic supplier-part mapping with simulated SAP data and no writes. The actual five-page invoice was reduced locally from 8,498,297 to 2,988,803 bytes in 1.1 seconds, preserving all five page dimensions and readable first-page detail.
- [ ] Production/Quality rollout requires operator deployment; live Production OCR/provider timings require server logs.

# Invoice total capture and PO UOM
- [x] Inspected both supplied PDFs locally: UltraTech base 162183.01/payable 191376.00; Sagar base 173213.41/payable 204392.00. Added explicit OCR base/payable fields and save consistency without duplicating item amounts.
- [x] Failed capture shows a message and edit icon before manual input; successful capture remains read-only. Eligible Change DMR recovery preserves configured writes, plant/role checks and posted locks.
- [x] Matched PO UOM, PO Quantity, Open Qty and Storage Location verified; both Unit/uom aliases follow PO Unit without changing invoice quantities.
- [x] 197 frontend tests, 9 extraction-instruction tests and 12 deployment integrity tests passed. Signed-in simulated desktop/phone checks verified capture, edit-icon confirm/cancel, exact create body, one recovery PATCH and reopened read-only totals with no real SAP writes. Build OK.
- [x] Updated Cloud ocr-invoice deployed; canonical self-hosted OCR function copies and checksums refreshed.
- [ ] Quality/Production requires operator deployment of updated frontend and OCR function package. Live provider extraction accuracy and real SAP acceptance remain operator-verified; old receipts are not rewritten automatically.

# Unloading Location header placement
- [x] Move Unloading Location between Vehicle Number and Remarks in shared receipt headers without changing SAP values.
- [x] 151 current receipt/OCR/header tests passed; signed-in desktop/phone checks verified field order, DSR/DER, read-only Display and an intercepted create body with UnloadingLocation unchanged. Build OK.
- Older receiptEntry tests still have 13 unrelated outdated invoice-total/tare expectations; no receipt logic was changed for this layout request.

# Change DMR missing invoice total
- [x] Show missing-total pencil entry for taxes-only saved headers independently of line-item amounts; preserve valid saved totals and legitimate zero totals.
- [x] Show compact setup guidance beside the missing total when configured SAP write fields are unavailable; do not add unconfigured payload fields.
- [x] 56 focused tests passed; signed-in simulated desktop/phone checks verified manual confirm, one exact header PATCH, read-only Display and settings details. No real SAP writes.
- [ ] Quality/Production rollout needs updated frontend dist; live SAP write acceptance and the server's saved Update Header settings remain operator-verified.

# Change DMR re-editing a saved invoice total
- [x] Allow an already-saved Total Invoice Value to be corrected again in Change DMR through the pencil, input, confirm and Save flow on unposted receipts.
- [x] Keep posted and read-only receipts locked, and keep the SAP-settings explanation when the update contract cannot write both totals.
- [x] 144 focused tests passed; signed-in simulated desktop/phone checks verified the re-edit, one exact header PATCH per save and read-only Display. No real SAP writes.
- [ ] Quality/Production rollout needs updated frontend dist; live SAP write acceptance remains operator-verified.
