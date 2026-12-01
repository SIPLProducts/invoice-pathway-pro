# Clear GRN result popups

## What changes

- Reformat the **GRN posted** SweetAlert so each result is easy to scan:
  - Line 1: **Gate ID:** selected Gate ID
  - Line 2: **Material Document:** returned document number/year, for example `5000001691 / 2026`
  - Show **Service Entry Sheet** on its own line only when SAP returns one.
- Reformat **GRN cancelled** in the same style:
  - **Gate ID:** `2007260040`
  - **Material Document:** `5000001691 / 2026`
  - **Cancelled By:** `5000001692 / 2026`
- If SAP returns multiple documents, show each document as a separate, clearly spaced result instead of joining everything with semicolons.
- Apply the same clear label-and-value presentation to the other existing SweetAlerts: DMR created/updated, line items updated, SES preview messages, confirmations, validation messages, and errors.
- Keep SAP error text intact, but improve wrapping and spacing so long messages remain readable on desktop and phones.
- Keep the current behavior unchanged: successful posting/cancellation resets the screen; failures preserve entered data for correction and retry.

## Technical approach

- Extend `src/lib/alerts.ts` with a reusable structured-details popup using safe text rendering rather than injecting SAP response HTML.
- Update `src/pages/GRNCreate.tsx` to pass Gate ID and returned document fields as separate details, using the existing PascalCase/case-normalized SAP field lookup.
- Update the other existing SweetAlert callers to use the shared detail layout where they currently build long sentences.
- Do not change SAP endpoints, posting payloads, cancellation payloads, middleware, or API settings.

## Verification

- Run the existing focused tests and check the preview build.
- In a signed-in browser session, simulate successful post and cancellation responses and verify the exact line order, multiple-document display, long-error wrapping, and phone layout.
- No live SAP post or cancellation will be sent during verification.
