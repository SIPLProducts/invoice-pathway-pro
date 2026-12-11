# Fix Quality’s Create DMR security-token error

## Confirmed issue
Your Quality screenshot at `http://192.168.1.40:8082/dmr/new` shows **Create failed — CSRF fetch failed (403)**. This is a SAP security-token request failure, not the earlier Dashboard access or frontend build error. The screenshot alone does not establish why the request was rejected.

## Plan
1. **Inspect Quality before changing anything.** Identify its running middleware service and source folder. Capture the failed request’s response in the browser Network tab and the corresponding middleware log, removing passwords, authorization headers, tokens, cookies and invoice data before sharing.
2. **Compare with the working environment.** Privately compare the Create DMR API endpoint, service path, SAP client, Basic Auth configuration and Scripts settings. Confirm that Quality runs the intended middleware version and loads its own `.env`, not Production’s settings. Do not copy Production credentials or endpoints into Quality blindly.
3. **Apply only the confirmed correction.** If Quality has stale middleware, deploy the reviewed files while preserving its private `.env`, then restart only its existing service. If the response identifies an incorrect target/client or missing SAP service authorization, correct that setting or authorization instead. Do not disable CSRF protection, enable cookies, bypass certificate checks, or alter receipt records to hide this failure.
4. **Verify safely.** First verify the same configured service’s read-only token request using Basic Auth without cookies. Confirm it no longer returns 403. An actual Save DMR test needs explicit permission to create a Quality SAP record; do not perform it automatically or call the full save flow verified without that test.

## Initial checks on the Quality server
Find the actual service first:

```bash
systemctl list-units --type=service --all | grep -i dmr
```

If it is named `dmr-middleware-quality.service`, inspect its source location and recent log locally:

```bash
sudo systemctl show dmr-middleware-quality.service -p WorkingDirectory -p ExecStart -p EnvironmentFiles
sudo journalctl -u dmr-middleware-quality.service --since "20 minutes ago" --no-pager
```

Do not send the full log or `.env`; share only the redacted failure status/message and service location. Existing logs may contain SAP request bodies.

## Technical scope
- The repository’s SAP client derives the token-fetch path from the configured service and appends the SAP client; per-API Scripts settings control whether a token fetch is requested.
- The exact Quality middleware version, request path and rejected response must be verified before selecting a code change.
- No database migration, frontend rebuild or Production change is planned unless the diagnosis demonstrates it is necessary.
- Report the exact changed files/settings and verification result after the correction.
