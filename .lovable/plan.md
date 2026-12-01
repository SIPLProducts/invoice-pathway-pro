# Material-document viewing choices

## Screen changes
- Place two checkbox-style, mutually exclusive choices immediately to the left of **Refresh**: **All Mat Doc** and **View Specific Doc**. Exactly one remains selected.
- Default to **All Mat Doc**. Selecting it changes the page title to **All Mat Doc**, hides the Gate ID filter, clears specific-document results, and requests the configured all-document API.
- Selecting **View Specific Doc** changes the page title to **View Specific Mat Doc**, clears the previous results, and displays the searchable Gate ID input with **View**.
- If a Gate ID has already been entered, switching to specific mode fetches its documents immediately. Otherwise, wait for a Gate ID and View/Enter rather than requesting an empty filter or loading all documents.
- Refresh and Retry repeat only the currently selected mode and submitted Gate ID. Disable them when specific mode has no submitted ID.
- Remove the redundant View All button below the header; the new choice performs that action.
- Keep table search and contained horizontal scrolling, with header choices wrapping cleanly on small screens.

## Specific-document API and response
- Update **Get Material Documents By Gate ID** in saved API Settings and defaults to the exact host supplied:
  `https://dde5e873-b32e-4495-9700-5a705108a5a6.abap.us10.hana.ondemand.com`
- Use GET on `/sap/opu/odata4/sap/zsb_gatematdoc_o4/srvd/sap/zsd_gatematdoc/0001/ZC_GateMatDoc?$filter=GateId eq '{gate_id}'`, replacing the placeholder safely with the entered ID.
- The filter is by **Gate ID**, not material-document number. Preserve all returned document items, including original and reversal documents.
- Add **Cancel Ref Doc** and **Cancel Ref Year** as standard columns alongside the existing fields. Use the attached response to test Gate `0000000006` with documents `5000001585` and `5000001597`, including reversal reference `5000001585` / `2026`.
- Do not substitute the uploaded response for live SAP data.
- Leave the all-document API address and all posting/cancellation APIs unchanged. The previous all-document SAP rejection remains a separate live-service limitation unless its configured address is corrected.

## SAP host routing
The middleware currently sends requests to its single configured SAP host, regardless of the API’s saved base URL. Updating the specific-document setting alone would therefore not reach the supplied Postman host.

- Add narrowly scoped host selection for the material-document GET request through the existing generic OData route.
- The browser sends the API’s configured SAP origin; middleware accepts it only when it matches an explicit server-side HTTPS origin allowlist. Reject unapproved hosts, user-info, arbitrary paths, and unsafe destinations; keep redirects disabled.
- Keep the default SAP host for other requests. Keep credentials server-side, Basic Auth per request, and cookie behaviour unchanged. No CSRF fetch or request body for these reads.
- Provide the necessary allowlist setting and middleware restart instructions; the remotely running middleware must be updated before the new host can be verified live.

## Verification
- Test mode selection, no empty-ID request, refresh staying in the selected mode, cancellation of outdated requests, and the exact Gate ID filter.
- Test the attached two-document response, reversal columns, leading zeros, pagination, and safe host approval/rejection.
- Verify signed-in desktop and phone flows, dynamic titles, input visibility, search, loading, errors, and table containment.
- Attempt read-only live GET verification after the updated middleware is available. Clearly distinguish simulated checks from live SAP results; make no SAP writes.