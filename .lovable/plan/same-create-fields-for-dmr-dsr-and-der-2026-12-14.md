# Same Create fields for DMR, DSR and DER

## What you will get

- Keep the existing **DMR / DSR / DER** tabs inside the current Create DMR screen. Do not add separate menu items, routes or screens.
- Show exactly the same fields and layout in all three tabs: all current DMR header fields, Vehicle Number beside Remarks, line items and totals. Add new DMR fields such as Remarks to DSR and DER too. EntryType remains hidden while its saved value is preserved.
- Keep the receipt type as the only difference today: saving records **DMR**, **DSR**, or **DER** correctly for history and approvals. Existing approval and posting rules stay unchanged.
- Provide **Save Draft**, draft resume/delete, OCR invoice files, attachment viewing and retry handling for all three types. Drafts and pending uploads stay separate by user and receipt type; existing DMR drafts and attachments remain available.
- Show saved DSR and DER invoices through the existing All DMR History three-dot menu, just like DMR invoices.
- Keep the form shared, with a small per-type field policy so DSR or DER fields can change later without copying the whole screen.

## Technical details

- Reuse `DMRNew.tsx` and the shared DMR field-layout helpers for the existing `/dmr/new` tabs; remove the presentation differences that currently hide Remarks only for DMR and show EntryType for DSR/DER.
- Keep the existing Create DMR route, menu entry and `dmr_create` permission. No new screen-permission migration is needed.
- Make browser draft and pending-attachment storage type-aware while retaining compatibility with existing DMR storage keys.
- Carry OCR files for DSR/DER, store the receipt type with staged attachment metadata, and finalize each attachment only against the same returned receipt ID and type.
- Add an incremental database migration only for receipt-typed invoice attachment authorization. Keep files private, preserve existing DMR rows and retain the existing Create DMR permission for all three tabs.
- Do not change SAP property names, request payloads, configured endpoints, middleware, GRN/SES posting targets, cancellation rules, or existing approval protections.

## Verification

- Add focused tests proving identical fields for DMR/DSR/DER, correct saved receipt types, draft isolation, attachment finalization and permission boundaries.
- Run the existing DMR entry, OCR, attachment, approval and posting regressions.
- Exercise the signed-in DMR, DSR and DER tabs with simulated SAP responses on desktop and mobile; confirm identical fields, one create request per save, correct type history and invoice readback. No live SAP writes.

## Deployment scope

Frontend changes plus one receipt-attachment database migration. No menu, route, role-permission or middleware change is needed; exact file and migration names will be listed after implementation.
