# DMR Production — Ubuntu server checklist

Public IP: **182.74.18.67**. These files prepare deployment; they do not access your server, verify free ports, configure your router, or guarantee error-free installation. Quality and PMS remain untouched.

**Important corrections:** an anon JWT and a newer publishable key are different formats with a similar public-client purpose, not identical secrets. Your existing self-hosted gateway normally uses its local `ANON_KEY`. SQL migrations are not universally idempotent; do not merge/replay them blindly. Users must be created through the Auth admin API, never hand-written inserts into managed auth tables. Existing access policies are required for safe public access and are not removed.

## Files and folders

```text
/opt/DMR/
  Quality/                         # leave current working app unchanged
  Production/
    Frontend/                      # repository source, local env, built dist
    Middleware/                    # contents of repository middleware/
    Backend/supabase/              # existing version-matched Docker stack
  Nginx/
    DMR_Quality
    DMR_Production
```

In the repository: `deployment/Production/Frontend/.env.example`, `Middleware/.env.example`, `Backend/.env.example`, `Backend/README.md`, `deployment/Nginx/DMR_Production`, `deployment/systemd/dmr-middleware-production.service`, and `deployment/scripts/check-production-ports.sh`. SQL/functions are already packaged in `deployment/Backend/` with `SHA256SUMS`; no Quality passwords, user dumps or tenant settings are included.

## 1. Choose HTTPS and check ports

| Service | Production | Exposure |
| --- | --- | --- |
| Nginx frontend + backend requests | HTTPS **9000**, or HTTPS **443** | Only public application listener |
| SAP middleware | **127.0.0.1:8081** | Nginx only; systemd, not PM2 |
| Backend gateway | **127.0.0.1:8002** | Nginx only |
| PostgreSQL | Docker network **5432** | No host mapping preferred |
| Optional database host mapping | **127.0.0.1:5435** | Only if required and separately checked |

These are proposed ports, not confirmed available ones. Run on Ubuntu:

```bash
bash /path/to/checkout/deployment/scripts/check-production-ports.sh 9000
sudo ss -ltnp
docker ps --format 'table {{.Names}}\t{{.Ports}}'
docker compose ls
```

443 can share an existing Nginx listener by domain-based virtual hosts if reviewed; a listener does not always mean it is unavailable. Do not stop PMS or Quality to free a port. Your router administrator must forward the chosen public TCP port to this server; check firewall rules without disabling them.

**HTTPS is mandatory before public login.** The supplied template uses `https://182.74.18.67:9000` and certificate files `/etc/nginx/tls/dmr-production/fullchain.pem` and `privkey.pem`. The certificate must be trusted and contain this IP in its subject alternative names. If you have a domain/certificate, replace the IP with the domain in Nginx and every public URL. For 443 change `listen 9000 ssl` to `listen 443 ssl`, remove `:9000` from public URLs, and retain certificate verification. Do not send login credentials over public HTTP or bypass certificate checks. Private certificate keys stay on the server with restricted access.

## 2. Transfer source without secrets or running data

Run transfers from the computer containing the checkout (Windows PowerShell for Windows paths), not the SSH shell. Transfer `deployment/` and the application/middleware source without `.git`, dependencies, builds or runtime `.env` files. Use your existing secure transfer process; do not copy backend volumes while they are running.

On Ubuntu, from the reviewed checkout:

```bash
sudo mkdir -p /opt/DMR/Production/{Frontend,Middleware,Backend} /opt/DMR/Nginx
sudo rsync -a --exclude='.git' --exclude='.env*' --exclude='node_modules' --exclude='dist' --exclude='middleware' --exclude='deployment' /path/to/checkout/ /opt/DMR/Production/Frontend/
sudo rsync -a --exclude='.env*' --exclude='node_modules' /path/to/checkout/middleware/ /opt/DMR/Production/Middleware/
```

Use the absolute checkout path for scripts below. Give your deployment account access to frontend source/build directories only; do not recursively change ownership of backend volumes.

## 3. Production Docker backend — reuse the known working version

Use the existing Production backend stack if already present. Otherwise provision a reviewed copy of the **same working Compose/config/image versions**, without copying Quality's live volumes, secrets or Auth records. This package does not include a substitute stack: Compose file, runner entrypoint, gateway configuration and initialized database must be version-matched. Do not download the latest images blindly.

Before starting, review the actual Compose file privately:

1. Use project name `dmr-production`; rename/remove every fixed `container_name` so none clashes with Quality/PMS.
2. Give each named volume, bind mount, network and database directory an independent Production location. Relative bind mounts must point inside Production, never Quality.
3. Replace the gateway's published HTTP mapping with `127.0.0.1:8002:8000` **if its container listens on 8000**; verify your actual stack. Merely changing a `.env` variable may still bind publicly.
4. Remove other host `ports` mappings (Studio, metadata, analytics, gateway TLS, DB, pooler, etc.). Services communicate through the Docker network. Docker-published ports can bypass normal firewall expectations.
5. Merge `Backend/.env.example` values into the complete, private, version-matched `.env`; do not replace the full `.env` with this partial template. Generate independent Production secrets through the stack's supported tooling. Verify signing/key configuration agrees everywhere.
6. Configure Auth site/external URLs for your chosen HTTPS origin, disable public/anonymous signup, and configure SMTP if email flows are needed. Runner credentials must point to Production's internal backend and matching service key, not Quality or Cloud.

Only after this review:

```bash
cd /opt/DMR/Production/Backend/supabase
docker compose -p dmr-production config --quiet
docker compose -p dmr-production up -d
docker compose -p dmr-production ps
```

Do not print full resolved Compose or environment files: they contain secrets. If using an existing differently named Production project, keep its identity instead of starting a second project. Do not run `down -v`.

### Keys: what goes where?

| Setting | Source and use |
| --- | --- |
| `ANON_KEY` | Local Production backend public-client JWT. Put this value privately in frontend `VITE_SUPABASE_PUBLISHABLE_KEY`. |
| Newer publishable key | Public-client format supported only by compatible backend versions; do not use the Cloud key against local Docker. |
| `SERVICE_ROLE_KEY` | Server-only privileged key, used by gateway/function runner; never any `VITE_*` variable. |
| `JWT_SECRET` | Server-only signing secret; generated keys must match it. |
| `POSTGRES_PASSWORD` | Server-only database password. |
| `PROXY_SECRET` | Separate Production SAP middleware secret matching saved Connection settings; do not put it in frontend env/source. |
| SAP username/password | Middleware server environment only. |
| `LLM_KEY_ENCRYPTION_KEY` | Function runner only, required for encrypted client-provider OCR settings. |

No actual keys can be supplied here because your independent server generates them. Previously exposed private credentials require a coordinated rotation, not reuse.

## 4. Database SQL and functions

Read `deployment/Backend/README.md`. Verify packaged files:

```bash
cd /path/to/checkout/deployment/Backend
sha256sum -c SHA256SUMS
```

Back up the actual Production database before changes. Match migration history **and schema**, then apply only missing canonical files in chronological baseline/numeric incremental order. Fresh Docker's managed schemas are not the application baseline. An existing database must not replay baseline SQL. Preserve all RLS policies, grants and permission checks; disabling them exposes public data and can break authenticated access.

If verified complete through 0017, use the existing guarded 0018/0019 helper with the actual Production DB container. For earlier prerequisites, a reviewed operator applies each missing canonical file with `psql -v ON_ERROR_STOP=1`; stop on the first failure. No invented single bootstrap file is provided because it could replay seeds or overwrite an existing installation.

Copy the six function directories and `_shared` from `deployment/Backend/functions/` into the **actual Production runner source mount**. Preserve its `main` entrypoint and JWT routing; configure all server-only requirements. Restart only that runner's actual Compose service and inspect logs without sharing secrets. File copies alone do not install a function runner.

Create Production users through the supported Auth admin API / working administration flow. Match `public.profiles.id` and assignment IDs to the actual local Auth UUIDs. Do not copy Cloud/Quality profile IDs or raw `auth.users`/`auth.identities` inserts; generated-column and user-loading errors came from that approach. Initial administrator provisioning must use your existing controlled server-side process, not a public bootstrap endpoint. Production roles, plant assignments, hierarchies and receipt classifications need deliberate setup; no automatic Quality data dump is included.

## 5. Middleware under systemd

Create `/opt/DMR/Production/Middleware/.env` privately using the supplied template. Enter Production SAP settings and new proxy secret, keeping `SAP_AUTH_MODE=basic_stateless`, port 8081 and host 127.0.0.1. Use the final HTTPS origin for both origin settings. No SAP cookies or browser sessions are required.

```bash
sudo chown www-data:www-data /opt/DMR/Production/Middleware/.env
sudo chmod 600 /opt/DMR/Production/Middleware/.env
sudo -u www-data test -r /opt/DMR/Production/Middleware/.env
cd /opt/DMR/Production/Middleware
npm ci
sudo cp /path/to/checkout/deployment/systemd/dmr-middleware-production.service /etc/systemd/system/
sudo systemctl daemon-reload
sudo systemctl enable --now dmr-middleware-production.service
sudo systemctl status dmr-middleware-production.service --no-pager
curl --fail http://127.0.0.1:8081/api/health
```

Verify the Node executable and source traversal permissions first. Do not enable PM2 alongside systemd. Quality's existing `dmr-sap-middleware.service` stays untouched. For later `.env` changes restart the Production service. Read logs with `sudo journalctl -u dmr-middleware-production.service -n 50 --no-pager`; do not share sensitive logs.

## 6. Frontend and Nginx

Copy the frontend example to `/opt/DMR/Production/Frontend/.env.production.local` and set its **matching local Production ANON_KEY** privately. URL must be the final HTTPS origin. Build using the locked dependencies:

```bash
bash /path/to/checkout/deployment/scripts/build-frontend.sh /opt/DMR/Production/Frontend
sudo cp /path/to/checkout/deployment/Nginx/DMR_Production /opt/DMR/Nginx/DMR_Production
```

Install the trusted certificate/key at the configured paths first. Include `include /opt/DMR/Nginx/DMR_Production;` once inside the main Nginx `http {}` block, **or** symlink to an already included sites-enabled directory, never both. Preserve existing PMS/Quality configuration.

```bash
sudo nginx -t && sudo systemctl reload nginx
```

The browser uses the one public origin for `/auth/v1`, `/rest/v1`, `/functions/v1`, `/storage/v1` and middleware `/api/`. Backend paths are preserved exactly. Studio is not publicly exposed; manage it using your existing private access procedure. Realtime is not required by this app and is not published in this template.

## 7. Verify safely before opening to users

1. With a trusted certificate, `curl --fail https://182.74.18.67:9000/api/health` (or chosen domain/443 URL).
2. Open Production and sign in with a Production Auth account. In browser requests, confirm the HTTPS Production origin, not Cloud or Quality.
3. Users and Approval Hierarchy must load and read back Production settings; verify functions have no missing imports/configuration. Do not post/cancel/approve/register real receipts or invoke paid OCR as smoke tests.
4. In SAP Connection settings, use the absolute public HTTPS Production origin and matching proxy secret; server-side plant/cancellation verification requires a reachable HTTPS origin. Test health and read-only SAP lists; preserve configured service/entity paths, do not guess endpoints.
5. Confirm Docker gateway binds localhost only, DB has no public host mapping, and PMS/Quality still work.

If login says `invalid_credentials`, verify the actual local Auth account/password, not app-only profiles. A key rejection means frontend key and backend signing configuration do not match. Missing application tables mean prerequisites are missing; do not fix them with partial hand-written SQL. Missing functions require the correct mount/runner restart. Restore prior frontend dist for frontend rollback; database rollback requires its reviewed backup plan.

**Still needed on your server:** confirmed port/router availability, complete version-matched Production Compose setup, independent private keys, trusted TLS certificate and actual migration state. This repository update performs no remote installation.