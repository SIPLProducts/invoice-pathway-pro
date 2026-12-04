# M1 — Read-only application assessment

## Scope and preservation
Assess DMR2GRN only. Do not redevelop, refactor, fix findings, upgrade dependencies, deploy, or begin another milestone.

Preserve every saved SAP API name, endpoint, payload, authentication setting, integration, database schema, permission, and deployment configuration. Never disclose credentials or call a live SAP write action. Approval of this plan authorizes assessment and isolated verification only, not application changes.

## Evidence confirmed during initial inspection

- The application uses React 18, Vite 5, TypeScript and Tailwind, with an existing Vitest configuration (`package.json`, `vitest.config.ts`).
- The live database has **11 public application tables**, all with row-level security enabled. Catalog reads confirmed seven public functions and the update, master-account protection and log-pruning triggers. The tables cover administration, SAP settings/logs and OCR settings/credentials; there are no public DMR/GRN/SES transaction tables in the inspected schema.
- Saved configuration contains **15 APIs plus the reserved global connection row**. Existing operations include DMR reads/create/header updates/item batch updates, PO/OBD lookup, GRN posting/cancellation, material-document reads and SES posting. All 15 saved APIs specify Basic authentication. Individual saved CSRF flags vary; omitted flags must not be interpreted as disabled without checking transport defaults.
- Saved GRN posting uses single/multiple templates selected by line count. The saved single template has PostingDate `2026-12-30`; the multiple template has PostingDate `2026-12-01`. Both contain StorageLocations and omit Serials. These values will be documented, not corrected. The request helper expands actual rows in automatic mode and preserves explicit configured JSON (`src/lib/grnRequest.ts`).
- **SES has a different contract from GRN:** its helper emits exactly current local PostingDate and one shared, required PerformanceDate (`src/lib/sesPostRequest.ts`). Do not apply the SES two-field contract to GRN.
- The saved GRN PO lookup and All PO List exclude `GR POSTED` and `SES POSTED`. Preserve these filters and distinguish them from Service Entry selection behavior.
- Authenticated database policies permit broad CRUD on `sap_api_configs`; administration tables use permission checks. Record this as an access-control assessment finding, not permission to change policies.
- Opening authenticated screens is not automatically read-only: SAP configuration initialization can insert missing APIs, refresh recognized settings and remove retired entries (`src/lib/sapApisStore.ts:687–855`). Browser verification must prevent those writes.
- Recent stored call logs include both successful requests and failures, including requests without an HTTP status and SAP HTTP 400/500 responses. These logs alone do not prove a present outage or its cause, and may include earlier simulated verification.
- Inventory found **39 frontend test files, two middleware test files and three server-function test files**. Tests have not been executed for M1. Current build/runtime error logs are unavailable; no clean-build claim is made. The project working tree was unchanged before creating this assessment plan.

### Source-assessment findings to include in the M1 report

- **Live versus sample data:** the main DMR list is SAP-backed, but the routed DMR detail page uses fixtures and falls back to the first document for an unmatched identifier (`src/App.tsx:48–52`, `src/pages/DMRDetail.tsx:2,24`). New DMR Save Draft has no handler; SES maintenance callbacks update local React state (`src/pages/DMRNew.tsx:389–403`, `src/pages/SESCreate.tsx:22–28,90–94`). Do not treat these as proven persistent transaction workflows.
- **Authorization:** GRN/SES routes are view-permission gated, while middleware uses an optional shared secret rather than user-role checks (`src/App.tsx:54–56`, `middleware/src/server.js:81–110`). The shared proxy secret is cached in browser storage (`src/lib/sapConnection.ts:20–39`). Actual external exposure and deployed secret enforcement are unverified.
- **Authentication and CSRF:** source defaults to cookie-free Basic Auth unless cookies are explicitly enabled. CSRF-protected stateless writes nevertheless forward temporary SAP cookies received during the token fetch (`middleware/src/sapClient.js:35–43,352–378,419–431`). The README describes a different default. Token-fetch error/missing-token handling and optional stateful cache isolation require assessment; no specific runtime failure is established.
- **Deployment:** Nginx, systemd and PM2 templates exist, but templates alone do not prove deployed TLS, restricted origins, mandatory proxy protection or SAP account privileges (`middleware/deploy/nginx-dmr.conf`, `middleware/deploy/dmr-sap-middleware.service`, `middleware/ecosystem.config.js`). Preserve them unchanged.
- **Reconstruction:** root npm and Bun lockfiles coexist, and database migrations are split between Cloud and Drizzle directories. Drizzle's schema source is blank. A reproducible fresh installation has not been demonstrated; do not upgrade dependencies or rewrite migration history to resolve this during M1.

## Assessment work

### 1. Application and DMR functionality
Map screens and user journeys for New DMR, All DMR, Change DMR, invoice OCR, PO lookup, GRN, material documents, All PO List, Service Entry and administration. Trace field definitions, prefill, validation, drafts, display-only restrictions, exports, receipt printing and success/failure resets. Separate fully connected functionality from local-only or unconfigured actions.

### 2. Database and compatibility
Document actual tables, keys, relationships, constraints, grants, policies, functions and triggers. Compare the live schema with both existing migration locations and deployment documentation. Identify where each kind of data is persisted—SAP, Lovable Cloud or browser storage—and record any gaps without changing them. Inspect only metadata and necessary non-sensitive configuration; do not read provider keys, SAP credentials or user personal data.

### 3. Integrations and API contracts
Create an operation-by-operation matrix of saved API names, configured methods/paths, placeholders, field mappings, response handling and consuming screens. Trace global connection precedence, middleware URL normalization, pagination, cancellation, alternate-origin restrictions, CORS, Basic Auth and CSRF handling. Explicitly distinguish browser cookies, stateless reads and any transient SAP write-session cookies found in source. Document actual behavior rather than assuming all requests are identical.

Verify the separate payload boundaries: DMR deep insert versus configured creation, changed-fields-only header updates, atomic item batches with Quantity/Unit pairing, GRN template mapping, cancellation and exact two-field SES posting. Preserve all existing contracts.

### 4. Safe verification
After assessment approval, run existing relevant tests with at most two workers. Review test setup first and block any real SAP, database or provider writes. Run existing middleware tests separately; run function tests only with the supported runner and safe mocks. Report commands, test counts, failures and skipped coverage exactly. Do not install packages, generate migrations or run manual builds/typechecks.

If screen interaction is necessary, use isolated intercepted requests and prevent all Cloud and SAP writes, including bootstrap and login side effects. Mark such results as simulated, not proof of live SAP posting. Do not create accounts or perform real posting/cancellation to complete the assessment. Any verification requiring real writes remains explicitly unverified.

### 5. M1 report and stop
Deliver a concise assessment with evidence references, functional/integration inventory, payload compatibility boundaries, prioritized risks, existing test results and verification limits. Findings are recommendations only; do not implement them.

Report explicitly:
- **Changed application files:** none.
- **Assessment metadata:** `.lovable/plan.md` only at this planning stage.
- **Database changes:** none; no migrations or data updates.
- **Integrations assessed for reuse:** existing SAP middleware/OData transport, Lovable Cloud authentication/settings/administration, OCR/provider handling, and existing export/print utilities as confirmed by source.
- **Test results:** distinguish newly executed tests from inspected tests and historical results.
- **Live SAP writes, deployments and later milestones:** none.

## Completion criteria
M1 is complete only when the read-only report and safe verification results are delivered, with unknowns clearly labeled. Preserve the pre-assessment application and configuration; do not automatically proceed to M2 or remediate any finding.