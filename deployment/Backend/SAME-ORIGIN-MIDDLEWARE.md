# Browser /api and a separate server destination

## What to keep in the application

In SAP API Settings → Connection & Credentials, save Middleware Base URL `/api`.
Browsers then use the portal's own origin, whether opened by domain, public IP or LAN IP.
Nginx must retain its existing `/api/` proxy to the middleware. Do not expose middleware or database ports publicly.

## Files to move

From the latest repository copy these into the existing functions bind mount, preserving `main`, other functions and all secrets:

- `deployment/Backend/functions/_shared/middlewareOrigin.ts`
- `deployment/Backend/functions/_shared/dmrPlants.ts`
- `deployment/Backend/functions/_shared/verifyGrnCancellation.ts`
- `deployment/Backend/functions/dmr-plants/index.ts`
- `deployment/Backend/functions/register-existing-dmrs/index.ts`
- `deployment/Backend/functions/cancel-receipt-grn/index.ts`

`verify-grn-cancellation` also uses the changed shared verifier: retain its existing entrypoint.
No SQL migration, frontend rebuild or middleware code change is required.
The refreshed `deployment/Backend/SHA256SUMS` verifies the packaged files; run `sha256sum -c SHA256SUMS` in that package before copying.

## Configure the existing function runner

In the `.env` belonging to the currently running Production Compose stack, set:

```dotenv
DMR_MIDDLEWARE_INTERNAL_URL=https://192.168.1.40:9000
DMR_MIDDLEWARE_ALLOWED_ORIGINS=https://192.168.1.40:9000
```

Merge these mappings into the existing `functions:` service's `environment:` section (not a replacement Compose file):

```yaml
DMR_MIDDLEWARE_INTERNAL_URL: ${DMR_MIDDLEWARE_INTERNAL_URL:-}
DMR_MIDDLEWARE_ALLOWED_ORIGINS: ${DMR_MIDDLEWARE_ALLOWED_ORIGINS:-}
```

Preserve other existing allowlist entries if needed. The scheme, host and port must match exactly.
Neither request headers nor browser settings can set the internal destination.
Only `/api`, `/api/` and `/` use this fallback. Existing absolute saved URLs retain their routing.
Missing internal configuration or a disallowed destination fails before sending credentials; no guessed LAN IP or TLS bypass is used.

From the actual Compose directory:

```bash
docker compose up -d --no-deps --force-recreate functions
docker compose ps functions
```

## TLS and reachability are still required

The example HTTPS LAN address works only if the function container can reach it and the served certificate covers `192.168.1.40` and is trusted by the function runner.
A DigiCert certificate for `risedmr.rithwikprojects.com` does not normally cover the LAN or public IP.
If using that certificate, configure internal DNS to resolve the domain to the LAN server and use `https://risedmr.rithwikprojects.com:9000` as the internal URL instead. Add that exact origin to the allowlist too.
Fix the certificate/private-key mismatch before reloading Nginx. This update cannot repair certificates or firewall forwarding.

An explicitly allowlisted private HTTP middleware endpoint is already supported for a reviewed, restricted internal network; it carries the proxy secret without TLS and must never be exposed publicly. Prefer trusted HTTPS. Do not use `localhost` unless the middleware is actually reachable inside that container.

## Verify before submitting

1. Confirm the internal URL's `/api/health` is reachable from the function container with certificate validation enabled.
2. Save `/api` in Connection & Credentials.
3. As an authorized administrator use **Refresh plants from DMR**; this is a read-only complete SAP check.
4. Open All DMR from the domain and verify Refresh. IP access still needs a certificate valid for that IP to avoid browser warnings.
5. Only submit the intended receipt once the read checks succeed; final approval may automatically post under current settings.

No live SAP posting or remote server configuration is performed by packaging this update.