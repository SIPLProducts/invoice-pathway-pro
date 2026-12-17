# Enable the existing LAN middleware safely

For browser access through any portal origin with Middleware Base URL `/api`, use [Browser /api and a separate server destination](SAME-ORIGIN-MIDDLEWARE.md) instead. That requires an explicit server-only internal URL and retains the trust and allowlist checks below.

This update supports the saved `https://192.168.1.40:9000` without requiring a working public IP or domain. It does not contact or modify your server automatically. Only the function sources and function-runner environment need updating; no frontend rebuild, SQL migration, middleware restart or database reset is needed.

## 1. Update function sources

From the latest repository checkout, verify `deployment/Backend/SHA256SUMS` with `sha256sum -c SHA256SUMS` inside that folder. Inspect your existing Compose `functions` service's bind mount. Copy the packaged `_shared`, `dmr-plants`, `register-existing-dmrs` and `verify-grn-cancellation` directories into that mounted function-source directory, preserving its `main` entrypoint and other functions. Do not overwrite Compose files, secrets or volumes.

## 2. Enable only the intended LAN origin

In `/opt/DMR/Production/Backend/.env`, add:

```dotenv
DMR_MIDDLEWARE_ALLOWED_ORIGINS=https://192.168.1.40:9000
```

Merge this mapping into the existing function-runner service's `environment` section (the current service is expected to be named `functions`; check `docker compose config --services` first):

```yaml
services:
  functions:
    environment:
      DMR_MIDDLEWARE_ALLOWED_ORIGINS: ${DMR_MIDDLEWARE_ALLOWED_ORIGINS:-}
```

This is a snippet, NOT a replacement Compose file. Setting `.env` alone does not pass the value into a running container. From the Backend folder, recreate only the inspected function-runner service to apply it:

```bash
docker compose up -d --no-deps --force-recreate functions
docker compose ps functions
```

Use the actual service name if different. Do not restart the whole stack or touch Quality. Check runner logs privately for import or TLS errors; never share logs containing secrets.

## 3. Reachability and certificate trust

- Keep Middleware URL `https://192.168.1.40:9000` in Connection & Credentials and save it.
- The function container must reach that address; a browser's green Reachable indicator only tests browser access.
- The HTTPS certificate must cover `192.168.1.40` and be trusted by the function runner. Install the internal CA through your existing runner's supported trust configuration when needed. Do not disable TLS validation or use certificate-ignore flags.
- Public HTTPS IPs/domains continue to work without an allowlist when reachable with trusted certificates.
- Additional approved origins can be comma-separated; scheme, host and port must match exactly. Never use wildcards.
- Explicit HTTP LAN origins are supported only when listed by the server administrator; prefer HTTPS because the proxy secret travels with requests. Never expose these internal HTTP endpoints publicly.
- `localhost`/`127.0.0.1` inside Docker refers to the function container, not the Ubuntu host; do not change the portal to host loopback unless your reviewed network setup makes it reachable.
- Cloud remains private-address-blocked by default. Credentials embedded in URLs, redirects, metadata endpoints and unrelated paths remain blocked.

## 4. Verify without a SAP write

After the restart, sign in and use the existing **Refresh plants from DMR** read check as an authorized administrator. Confirm the plant list loads from SAP. This does not post or cancel a GRN. Only submit/approve a real receipt when intended: final approval can invoke the configured automatic SAP posting. A TLS/network error must be resolved before submission; the allowlist does not bypass plant checks, permissions or duplicate-posting protections.