# Simplify SAP result alerts

## Requested change
Show a short error alert instead of the complete response JSON:

- **HTTP status:** 400
- **Error code:** SABP_BEHV/100
- **Error message:** No material document returned

## Implementation
- Update the shared alert formatter used by GRN posting, cancellation and approval posting. It currently includes the entire serialized SAP response.
- Extract the original SAP error code and message, including when nested inside the middleware's `error.sapBody`, rather than displaying its generic `sap_error` wrapper.
- Hide raw JSON, targets and internal diagnostics. Use the existing error message when no structured SAP error is available; do not invent a code or HTTP status.
- Retain a brief separate retry-safety warning when applicable, without appending it to SAP's error message. Keep duplicate protection unchanged.
- Keep successful alerts focused on returned document identifiers rather than full response JSON.

## Verification
- Test direct SAP errors, middleware-wrapped errors, missing/malformed responses and existing successful document summaries.
- Verify an intercepted HTTP 400 produces the three requested details in SweetAlert on desktop and phone, with no raw JSON.
- Preserve SAP endpoints, requests, authentication, posting locks and database structure; make no live SAP writes.

## Technical scope
Expected changes: `src/lib/grnPostResult.ts` and its tests, plus affected alert tests if required. No database or middleware changes.
