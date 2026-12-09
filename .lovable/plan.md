# Fix Production middleware access through the public IP

## What the screenshots confirm
- All DMR loads through `https://192.168.1.40:9000`.
- The portal opens through `https://182.74.18.67:9000`, but its failed middleware request still targets `https://192.168.1.40:9000`.
- Both screenshots show a browser certificate warning. The exact certificate fault and network/CORS failure are not yet confirmed.
- The checked Production Nginx template already forwards `/api/` to `127.0.0.1:8081`. The installed server configuration still needs verification.

## Plan
1. **Confirm the server connection before changing it.** Obtain read-only results from the Production server: middleware `/api/health` on localhost, public HTTPS `/api/health`, Nginx validation and relevant error logs. Check the browser’s failed request and certificate details. Do not share secrets or full environment files.
2. **Correct the shared middleware address.** After public health and trusted HTTPS are verified, save `https://182.74.18.67:9000` in Production’s Connection & Credentials. Keep the existing proxy secret private and leave SAP credentials in the middleware. This full address works for browser and server-side calls; do not replace it with `/api` globally because server-side verification requires a complete URL.
3. **Correct only the confirmed server fault.** Check that the installed Nginx `/api/` forwarding matches the template. Allow both exact Production portal origins in middleware CORS if both LAN and public access are required. Repair certificate trust, forwarding or firewall configuration only if the checks demonstrate a problem. Keep middleware port 8081, backend gateway and database private; do not disable certificate validation or open all origins.
4. **Provide precise deployment instructions.** Supply the exact settings, affected files and narrowly scoped validation/reload commands. Change deployment templates or application code only if investigation proves they need correction. Preserve Quality, PMS, existing data and API definitions.
5. **Verify the result.** Test from outside the office network and on LAN: public `/api/health`, signed-in All DMR loading real SAP records, and the existing read-only connection/plant checks. Confirm requests use the intended address, with no certificate or CORS error. Do not create DMRs, approve receipts, post or cancel SAP documents during testing.

## Technical safeguards
- No blanket replacement of saved SAP API URLs, database migration, credential reset or container-volume deletion.
- Keep server-side LAN allowlisting and TLS trust in place for existing LAN verification.
- If code changes are needed, add targeted tests for URL resolution and run the affected tests and deployment checks.

## Access limitation
The remote Ubuntu server is not accessible from this workspace. Server-specific diagnosis and validation require read-only command results from your administrator; approval does not automatically change that server. A frontend rebuild is needed only if application code changes, not for a saved connection setting.
