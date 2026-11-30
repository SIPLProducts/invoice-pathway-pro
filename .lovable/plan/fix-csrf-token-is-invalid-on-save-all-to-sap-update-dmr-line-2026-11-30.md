# Fix "CSRF token is invalid" on Save All to SAP (Update DMR line items)

## What the Word file says
The token is not written in the document, but the **Script** in it (the Postman pre-request script) does fetch one:
it calls the service with `x-csrf-token: fetch`, reads the token SAP sends back and adds it to the `$batch` call.
SAP requires this for every write (POST / PATCH / $batch). Postman also quietly keeps the cookies SAP returns
with that token, and SAP only accepts the token together with those cookies.

## Why it fails in the app
- Create DMR, Update DMR header, Post / Cancel GRN: the middleware copies the script exactly — fresh token,
  plus that call's cookies, used on that one write. These work.
- Save All to SAP (`$batch`) uses an older path: it reuses a cached token and sends **no cookies**
  (cookies are turned off). SAP cannot match the token to a session, so it answers "CSRF token is invalid".
  The retry on 403 has the same gap.

## Fix
1. `middleware/src/sapClient.js` → `sapBatch`: do what the script does on every save —
   fetch a fresh token with `x-csrf-token: fetch`, take the cookies from that response, and send both
   on the `$batch` POST only. No caching. On 403, refetch once the same way.
2. Respect the API's "Fetch CSRF before request" toggle from the Scripts tab (off = send no token), same as other writes.
3. Log `[SAP BATCH] CSRF fetch <status> token=received|missing` (never the token value).
4. Add a small test that the batch call sends the token and cookies from the fetch.

## After
Restart the middleware (local and Ubuntu) and publish, then try Save All to SAP on a test DMR.
No real SAP save will be run by me, because it would change a live DMR.
