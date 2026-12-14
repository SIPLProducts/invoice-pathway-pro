# Backend files to deploy on the existing DMR server

This folder contains byte-exact deployment copies, not a new Docker stack:

```text
Backend/
  migrations/baseline/      # 3 original SQL migrations, for prerequisite review
  migrations/incremental/   # 0000 through 0027, complete SQL files
  functions/
    _shared/
    admin-users/
    dmr-plants/
    register-existing-dmrs/
    verify-grn-cancellation/
    llm-settings/
    ocr-invoice/
  SHA256SUMS
```

## 1. Copy and verify

Copy the repository's `deployment` folder to `/opt/DMR/Quality/Frontend/deployment` (or use the existing checkout there). Do not overwrite the backend's compose files, `.env`, function runner entrypoint, or data volumes.

```bash
cd /opt/DMR/Quality/Frontend/deployment/Backend
sha256sum -c SHA256SUMS
```

## 2. Which migrations are required?

Back up the actual Quality database first. Compare its migration history AND schema with the original baseline and incremental SQL files. The required files depend on what was already installed; this package cannot detect your remote server's history.

- Baseline: the three timestamp-named files in `migrations/baseline/`; do not replay them on the working database.
- `0000–0003`: SAP call logs and protected OCR/LLM settings.
- `0004–0006`: receipt records, history and permissions.
- `0007–0008`: approval hierarchy and approval engine permissions.
- `0009–0012`: posting orchestration and authorized final-approval preparation.
- `0013–0015`: verified GRN cancellation and guarded new-round reposting.
- `0016_verified_dmr_plant_selection.sql`: server-verified SAP plant routing.
- `0017_verified_existing_dmr_registration.sql`: protected existing-receipt registration.
- `0018_independent_approval_posting_targets.sql`: independent GRN/SES rows.
- `0019_serialize_legacy_posting_settings.sql`: compatible serialized legacy saves.
- `0020_receipt_approver_names.sql`: receipt-scoped eligible approver names, without opening the user directory. For a self-hosted database already verified through 0019, apply this file once and deploy the updated frontend; no middleware or function-runner changes are needed for this feature.
- `0021_approval_people_and_comments.sql`: named decision history and plant-scoped approver names/SAP User IDs. Back up and confirm prerequisites through 0020, apply only the missing migration, then deploy the updated frontend. No user data import, directory-policy relaxation, middleware change or function-runner restart is required.
- `0022_receipt_approver_identities.sql`: paired names and SAP User IDs for all receipt approval levels beside Approval comments. After a backup and prerequisite verification through 0021, apply this missing migration and deploy the frontend. Existing names, decisions and permissions are preserved; no middleware or function-runner change is needed.

- `0023_selected_approval_users.sql`: individual approver selection per level, with protected user identities, per-round user snapshots and selected-user decision/posting actor checks. Back up and verify prerequisites through 0022, apply this missing migration, then deploy the updated frontend. Existing role-based rounds remain unchanged. Administrators must explicitly select and save users in existing hierarchies before new approval rounds; no users are assigned automatically. Old frontend hierarchy saves are intentionally blocked. No middleware or function-runner changes are needed.

- `0024_dmr_invoice_attachments.sql`: private invoice metadata, uploader-owned staging and idempotent receipt-owned finalization. Follow [INVOICE-ATTACHMENTS.md](INVOICE-ATTACHMENTS.md) for bucket creation through the Storage API, storage persistence/backups, frontend rollout and exact changed files. Preserve existing DMR view permissions; no SAP middleware or function-runner changes.

- `0025_serialize_dmr_invoice_cleanup.sql`: serialize staged-file cleanup against final attachment linking so linked evidence cannot be deleted by a racing cleanup request. Apply after 0024.

- `0026_independent_screen_permissions.sql` and `0027_screen_permission_role_union.sql`: separate screen access in module cards, safe initialization from legacy route permissions and additive active-role checks. Apply after 0025 and deploy the matching frontend plus the two changed server functions; follow [SCREEN-PERMISSIONS.md](SCREEN-PERMISSIONS.md).

- `0031_receipt_invoice_attachment_types.sql`: type-tagged private DMR/DSR/DER invoice staging and same-type finalization. For a target verified through 0030, apply this missing migration once and deploy the updated frontend. Existing attachments remain DMR, permissions stay unchanged, and no middleware or function-runner change is needed.

For a database verified complete through **0017**, apply **0018 and 0019 together** using the existing helper from the full repository checkout:

```bash
cd /opt/DMR/Quality/Frontend
bash deployment/scripts/apply-posting-upgrade.sh ACTUAL_QUALITY_DB_CONTAINER --backup-and-prerequisites-confirmed
```

Replace `ACTUAL_QUALITY_DB_CONTAINER` with the inspected existing container name. The helper does not take a backup: the flag confirms you already did. It refuses an existing target table, including partial installs; investigate rather than bypassing the guard. If earlier files are missing, review and apply only the missing prerequisites in numeric order before this upgrade. Do not blindly execute every SQL file.

## 3. Which functions are required?

Deploy the six function directories and `_shared` together through the existing self-hosted function runner:

| Directory | Purpose |
| --- | --- |
| `admin-users` | User administration and access assignments |
| `dmr-plants` | Verified SAP plant reads for approval routing |
| `register-existing-dmrs` | Admin-previewed registration of unclassified SAP receipts |
| `verify-grn-cancellation` | SAP reversal verification before reposting |
| `llm-settings` | Protected global OCR provider configuration |
| `ocr-invoice` | Authenticated invoice OCR |
| `_shared` | Dependencies imported by the functions above |

Identify the current runner's bind mount and routing before copying. Copy `functions/` into that configured function-source directory, preserving its existing `main` entrypoint and other services. Restart only the actual DMR function-runner service; no container name or compose service is assumed here. These folders alone do not install a function runner. Do not use Cloud deployment commands to deploy to your local server.

Keep the local backend URL, service credentials and provider secrets exclusively in the runner's server-side environment. Preserve signed-in-user and permission checks; do not enable anonymous access to work around configuration errors. OCR requires `LLM_KEY_ENCRYPTION_KEY` and configured provider access. Managed Cloud AI availability is not guaranteed on this server.

For private LAN middleware, follow [LAN-MIDDLEWARE.md](LAN-MIDDLEWARE.md). Private origins require an exact server-owned allowlist; merely saving a browser-reachable URL does not enable server access.

## 4. Verify safely

Sign in at `http://192.168.1.40:8082`. Verify Users and Approval Hierarchy load and saved GRN/SES rows read back from the local database. Check runner logs for missing imports/configuration without printing environment values. Do not approve, post, cancel, register real receipts or invoke paid OCR as smoke tests.

## Updating this package

Canonical sources remain `supabase/migrations`, `drizzle/migrations`, and `supabase/functions`. After changing them, refresh the copies from the repository root:

```bash
python3 deployment/scripts/package-backend.py
python3 deployment/test_deployment.py
```

No credentials, Docker volumes or runtime `.env` files are included.