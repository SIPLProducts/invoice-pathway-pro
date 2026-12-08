# DMR server deployment

These are deployment templates, not a replacement Docker stack. No passwords, keys, database dumps, compiled frontend or dependencies are included. Application source remains at the repository root; middleware remains in `middleware/`; migrations and server functions remain in their existing folders.

## Server layout

```text
/opt/DMR/
  Quality/
    Frontend/                 # repository frontend source and built dist
    Middleware/               # contents of repository middleware/ (no extra nesting)
    Backend/supabase/         # EXISTING self-hosted Docker stack, data and secrets
  Production/
    Frontend/
    Middleware/
    Backend/supabase/
  Nginx/
    DMR_Quality
    DMR_Production
```

Quality follows your current Nginx setup: frontend 8082, middleware 8080, backend gateway `http://192.168.1.40:8001`. Production uses HTTPS 9000 (or reviewed HTTPS 443), middleware 8081 and a localhost-only gateway 8002; availability is not yet verified on your server. Follow [Production/README.md](Production/README.md) for complete steps and keys. Folder names alone do NOT isolate databases or SAP tenants.

## 1. Get the latest repository on your local computer

Synchronize your connected Git repository first. The `deployment/` folder is next to `src/`, `middleware/` and `drizzle/`. Transfer the current source to the server without overwriting live `.env`, Docker volumes or existing backend configuration. Keep backups outside the served `dist` directory. Do not copy `.git`, `node_modules`, `dist`, private keys or local `.env` files from another machine.

For a reviewed frontend copy from a checkout on the Ubuntu server (replace `/path/to/checkout`):

```bash
sudo rsync -a --exclude='.git' --exclude='.env*' --exclude='node_modules' --exclude='dist' --exclude='middleware' --exclude='deployment' /path/to/checkout/ /opt/DMR/Quality/Frontend/
sudo rsync -a --exclude='.env*' --exclude='node_modules' /path/to/checkout/middleware/ /opt/DMR/Quality/Middleware/
```

These commands intentionally do not use `--delete`. Review ownership for your deployment account; do not recursively change ownership of backend volumes.

## 2. Configure and build the frontend

Copy `Quality/Frontend/.env.example` to `/opt/DMR/Quality/Frontend/.env.production.local`. On the server, put the **current local backend's ANON_KEY** in `VITE_SUPABASE_PUBLISHABLE_KEY`. Get it privately from the `.env` belonging to the Docker stack that actually serves port 8001. Do not paste it into chat. Never use SERVICE_ROLE_KEY, JWT_SECRET, database passwords or SAP credentials in any `VITE_*` variable. The Cloud key does not authenticate against a separate local backend.

```bash
bash /path/to/checkout/deployment/scripts/build-frontend.sh /opt/DMR/Quality/Frontend
```

This uses `npm ci` with the committed lockfile, then `npm run build`. It does not upgrade dependencies. Vite reads these values at build time; changing `.env` after a build is insufficient. Use the Production template for a separately configured Production build. HTTP LAN access is for internal testing; use HTTPS before transmitting credentials outside a trusted network.

## 3. Preserve the working backend

Read `Quality/Backend/README.md` before any database changes. Do NOT run a second copied Compose stack against the same volumes. Check the actual running container/project and volumes first. Moving a Compose directory can change relative bind mounts, even with the same project name.

The partial SQL shown earlier in chat is **not** the complete multi-target upgrade. Use the committed, unmodified `drizzle/migrations/0018_independent_approval_posting_targets.sql` and `0019_serialize_legacy_posting_settings.sql`, after checking all prerequisite migrations and taking a database backup. The helper in `scripts/apply-posting-upgrade.sh` refuses an existing target table and applies both migrations together; it is for a reviewed installation through 0017, not a general migration runner.

## 4. Middleware

The SQL and function sources are now included in [`Backend/`](Backend/README.md). Follow that guide to select only missing migrations and deploy the six functions plus shared dependencies through the existing local runner; copying files alone does not apply migrations or install a runner.

Preserve your working SAP URL, user/password and proxy secret. Compare them privately with `Quality/Middleware/.env.example`; use `SAP_AUTH_MODE=basic_stateless`. Install using `npm ci` inside `/opt/DMR/Quality/Middleware`. No SAP endpoints or payload contracts are changed by this folder.

If the existing middleware already listens on 8080, update/restart its EXISTING service instead of enabling a duplicate. If installing a new service, review `systemd/dmr-middleware-quality.service` and the Node path (`command -v node`), then install it in `/etc/systemd/system/`. The service expects `src/server.js` directly under Middleware. Ensure `www-data` can traverse/read the source and owns the protected `.env` with mode 600. Do not make credentials world-readable.

In SAP Settings → Connection & Credentials, set the Quality middleware URL explicitly to `http://192.168.1.40:8082`, and the matching proxy secret. Service-specific settings stay in the existing SAP API configuration.

## 5. Nginx

Copy `Nginx/DMR_Quality` to `/opt/DMR/Nginx/DMR_Quality`. Disable the OLD `dmr` site/include before enabling the replacement on the same port. Choose **one** inclusion method:

- Symlink the selected file into `/etc/nginx/sites-enabled/` if that directory is already included; OR
- Add `include /opt/DMR/Nginx/DMR_Quality;` inside the `http {}` block of `/etc/nginx/nginx.conf` (and the Production file only when ready).

Do not use both methods. Check for existing listeners; never replace PMS configuration. Production additionally requires the certificate paths in its template. Run `sudo nginx -t`, and reload only if it passes: `sudo systemctl reload nginx`.

## 6. Verify without SAP writes

```bash
curl --fail http://127.0.0.1:8080/api/health
curl --fail http://192.168.1.40:8082/api/health
```

Open the portal on 8082. Sign in and check Users popups, SAP posting rows and read-only SAP lists. Browser database/auth requests must reach the intended local backend on 8001, not Cloud. Confirm required server functions exist before testing approval submission. Do not approve/post/cancel as a deployment smoke test: those actions can write to SAP. If old screens remain, check the service worker/cache and clear this site's stored data (this signs you out).

Rollback frontend using your saved `dist` backup; database rollback requires a separately reviewed plan. No server services or database were changed by adding these files.
