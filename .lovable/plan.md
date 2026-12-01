# Restore material-document viewing

## Confirmed causes
1. **View Specific Doc:** The request for Gate ID `0000000006` includes the intended `dde5e873-…` SAP host, but your running middleware rejects it with `sap_read_origin_rejected` (HTTP 400). This happens before SAP is called. The middleware checks the requested host against `SAP_BASE_URL` and `SAP_READ_ALLOWED_ORIGINS`.
2. **All Mat Doc:** The request reaches the `1f674db9-…` SAP host and SAP returns HTTP 403: `Service 'ZSD_GATEMATDOC' repository 'SRVD' is not assigned to group 'ZSB_GATEMATDOC_O4'`. This is a SAP service-configuration error, not a login, payload, or CSRF error.

## Fix specific viewing first
- On the Windows computer running the middleware, add this setting to `middleware/.env` (preserve any other approved hosts):

```dotenv
SAP_READ_ALLOWED_ORIGINS=https://dde5e873-b32e-4495-9700-5a705108a5a6.abap.us10.hana.ondemand.com
```

- Stop and restart the running middleware so it loads the setting. From your current `middleware/src` folder, start it again with `node server.js`.
- Leave the global SAP host, credentials, ngrok address, and write APIs unchanged. Do not disable the allowlist.
- Select View Specific Doc, enter `0000000006`, and click View. Confirm the request reaches the approved SAP host and displays returned documents; check any subsequent SAP error separately.

## Resolve All Mat Doc
- Test the same material-document entity on the supplied `dde5e873-…` host **without** the Gate ID filter, using a read-only request through the approved middleware.
- If SAP returns documents successfully, update only the saved **Get All Material Documents** API address to that verified host.
- If SAP rejects that read, keep the existing setting unchanged and provide the exact SAP error for your SAP team to confirm the all-document service address or service assignment.

## Verification and limits
- Verify both viewing choices, Refresh, and returned document rows through the screen.
- No material documents will be created, changed, or cancelled; no authentication or credential changes are needed.
- The immediate specific-view fix is a setting on your external Windows middleware. Changes inside Lovable alone cannot update that running process.
