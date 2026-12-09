# Enable LAN verification on Production

Keep the portal Middleware URL as `https://192.168.1.40:9000`. The repository already includes LAN setup instructions; the remote installation and certificate trust remain unverified.

## Safe rollout

1. **Stage the update separately.** In WinSCP, create `/opt/DMR/Production/Backend/lan-update` and upload the local deployment `Backend` package there. Do not overwrite the existing `supabase` folder, Compose files, `.env`, or database volumes. Verify the staged package checksums before installation.
2. **Confirm the active location locally.** Use `/opt/DMR/Production/Backend/supabase` from the screenshots as the starting point, not a guaranteed active configuration. Inspect the running function service’s source mount and environment-file mapping privately. Do not guess a `volumes/functions` destination or copy into an unconfirmed folder.
3. **Install only the verification update.** Back up the affected function sources and privately back up the active Compose/environment files. Copy the packaged `_shared`, `dmr-plants`, `register-existing-dmrs`, and `verify-grn-cancellation` directories into the confirmed source mount. Preserve `main` and unrelated functions.
4. **Enable the exact LAN address.** Add the server allowlist setting to the environment actually loaded by this Compose setup, and explicitly pass it into the existing function-runner service. Do not replace the whole `.env` or Compose file.
5. **Restart only the confirmed function service.** Recreate that service to load the environment change, leaving Quality, PMS, the database, and middleware untouched. This step waits until the active service and mount have been confirmed locally; no remote changes are made automatically.
6. **Verify without posting.** Confirm service health and use **Refresh plants from DMR** as an authorized administrator. Resolve any network or certificate-trust failure before attempting approval. Do not approve, post, or cancel a real receipt as a test.

## Technical details

```dotenv
DMR_MIDDLEWARE_ALLOWED_ORIGINS=https://192.168.1.40:9000
```

Merge into the confirmed function service’s existing `environment` section:

```yaml
DMR_MIDDLEWARE_ALLOWED_ORIGINS: ${DMR_MIDDLEWARE_ALLOWED_ORIGINS:-}
```

- Match scheme, host, and port exactly; do not use wildcards.
- HTTPS certificates must cover the LAN IP and be trusted by the function runner; do not disable TLS checks.
- A frontend rebuild and SQL migrations are not required for this update.
- Public HTTPS IPs/domains remain supported when reachable and certificate-valid.
- Use `deployment/Backend/LAN-MIDDLEWARE.md` for the packaged procedure, adapting its folder references to the confirmed active Compose location.

## Completion boundary

Repository preparation is separate from server installation. Production is ready only after the operator installs the update, confirms the server environment and certificate trust, and successfully reads SAP plants through the signed-in portal.