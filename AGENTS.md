- Nothing SAP-service-specific is hardcoded in the middleware (service path, entity names, key properties, $expand nav, function paths); the web app derives them from the endpoints in SAP API Settings and sends them per request (x-sap-service-path / -header-entity / -item-entity / -header-keys / -item-keys / -item-nav, or the full path via x-sap-path to /api/odata), with middleware/.env as fallback — so any OData service works without code changes.
- Middleware URL and proxy secret are global (Connection & Credentials tab, stored as reserved '__connection__' row in sap_api_configs) and override per-API values; why: change once, every API follows. SAP user/password stay in middleware/.env, never in the browser.
- Middleware base URL is normalized by normalizeProxyBase: '/api' or a trailing '/api' means server root (callers append '/api/...'); why: Nginx same-origin deploys must not produce /api/api.
- Shared SAP display/export path reads prefer exact properties, then a unique case/underscore-normalized match; why: saved response fields must work with PascalCase services without changing returned data or guessing ambiguous keys.
- DMR line items are saved together via one SAP $batch call (middleware POST /api/gate/batch, only changed fields per changed line); item entity/key names come from the batch API's batchItemEndpoint; why: atomic multi-line save without hardcoding SAP names.
- Keep GRN posting payload validation, row-position mapping, saved-contract refresh, and response deduplication in pure helpers without mutating SAP identifiers; why: posting contracts can be tested independently without affecting other SAP operations.
- Read material documents through the configured generic OData route, with service-scoped pagination and composite item identities in pure helpers; why: all pages and distinct items must remain visible without adding SAP-specific middleware routes.
- Alternate generic SAP read origins require a server-side HTTPS allowlist and cookie-free Basic Auth, with no redirects; why: per-API tenants must not expose credentials to arbitrary destinations or change write routing.

- Keep GRN action choices and write eligibility in a shared pure helper; Display-mode controls and submit guards must use it so viewing cannot trigger SAP writes.

- Render structured SweetAlert details through the shared alerts helper using text nodes; why: consistent readable results without interpreting SAP text as HTML.

- Scope header-row and cell presentation through optional SapLiveTable rowClassName and renderCell callbacks, sharing one status-tone helper; why: All DMR row colors and badges must stay consistent without affecting other tables or SAP data.
- Keep action gradients in semantic CSS tokens and shared Button variants; pass confirmation tones explicitly rather than inferring them from labels, so visual meaning stays stable when wording changes.
- Share save/submit and export presentation through semantic Button variants and CSS tokens, with export as the FileActionButton default; why: matching file and form actions must not depend on label detection or duplicate page styling.
- Choose file-action glow through the shared Button effect prop, never labels or icon detection; isolate fill/glow layers beneath content so visual treatments remain predictable for links and icon-only controls.
- Track filled state in shared form controls and style native controlled inputs through their value attributes; keep presentation in semantic CSS tokens and preserve validation overrides so appearance never changes form data or submission behavior.
