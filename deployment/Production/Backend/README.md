# Existing self-hosted backend only

Production setup and Docker isolation checklist: [../README.md](../README.md).
Use gateway `127.0.0.1:8002` behind public HTTPS and no public database port.
This package deliberately does not invent a replacement Compose stack or auth-table SQL.

Keep the working Docker compose files, `.env`, named/bind volumes and backups on the server; they are intentionally NOT committed here. Preserve the current container names and runtime project identity until a reviewed migration is complete. Never start a second stack from a copied directory against the original volumes or publish ports already used by PMS/DMR.

Quality currently expects gateway port 8001. A separate Production backend needs distinct project/container names, ports, volumes, signing keys and users; do not invent them or reuse Quality's data for isolation. Check the real stack with `docker compose ps` and `docker inspect` privately before changing anything. Do not share environment or inspect output containing credentials.

Frontend changes alone do not install server functionality. Review existing schema/migration history against repository `supabase/migrations/` (baseline) and `drizzle/migrations/` (incremental changes). Do not reapply baseline SQL or skip prerequisites. For the latest multi-target posting upgrade, see `deployment/scripts/apply-posting-upgrade.sh`; it applies complete 0018 + 0019 atomically after an operator-confirmed backup/prerequisite review. An existing table blocks rerun, including partial installs; inspect those separately rather than guessing.

Deploy/review server functions from repository `supabase/functions/` using your existing self-hosted function runner: `admin-users`, `dmr-plants`, `register-existing-dmrs`, `verify-grn-cancellation`, `llm-settings`, `ocr-invoice` and `_shared`. Preserve authenticated access checks and function-specific configuration. They require local backend URLs/keys server-side; service keys must never enter frontend configuration. OCR needs server-side encryption/provider settings; managed Cloud AI access is not automatically available on a local server. Do not test using paid OCR or live SAP writes.

Previously shared backend private credentials should be rotated through a coordinated server procedure; changing signing keys invalidates sessions and requires matching gateway/auth/runtime configuration. Do not commit those credentials or rotate them blindly during this deployment.

## LAN middleware verification (no public IP required)

See [LAN middleware setup](../../Backend/LAN-MIDDLEWARE.md) for the exact-origin server allowlist, function-source update, TLS checks and restart procedure. Keep the portal's saved LAN middleware URL; a frontend rebuild and database migration are not required for this change.
