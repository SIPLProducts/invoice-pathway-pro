# Same Create fields for DMR, DSR and DER

## What you will get

- Add **Create DSR** and **Create DER** beside **Create DMR** in the DMR menu. Each opens the same entry form with its receipt type already selected.
- Show exactly the same fields and layout for all three types: all current DMR header fields, Vehicle Number beside Remarks, line items and totals. EntryType remains hidden while its saved value is preserved.
- Keep the receipt type as the only difference today: saving records **DMR**, **DSR**, or **DER** correctly for history and approvals. Existing approval and posting rules stay unchanged.
- Provide **Save Draft**, draft resume/delete, OCR invoice files, attachment viewing and retry handling for all three types. Drafts and pending uploads stay separate by user and receipt type; existing DMR drafts and attachments remain available.
- Show saved DSR and DER invoices through the existing All DMR History three-dot menu, just like DMR invoices.
- Keep the form shared, with a small per-type field policy so DSR or DER fields can change later without copying the whole screen.

## Technical details

- Reuse `DMRNew.tsx` and the shared DMR field-layout helpers for `/dmr/new`, `/dsr/new` and `/der/new`; remove the presentation differences that currently hide Remarks only for DMR and show EntryType for DSR/DER.
- Make save permission and type switching respect the selected receipt type. Add independent `dsr_create` and `der_create` screen permissions to routes, menus, permission cards and server checks; copy missing grants from existing Create DMR access without overwriting customized roles.
- Make browser draft and pending-attachment storage type-aware while retaining compatibility with existing DMR storage keys.
- Carry OCR files for DSR/DER, store the receipt type with staged attachment metadata, and finalize each attachment only against the same returned receipt ID and type.
- Add incremental database migrations for the new screen grants and receipt-typed invoice attachment authorization. Update receipt record/history and attachment policies to require the matching create permission; keep files private and preserve existing DMR rows.
- Do not change SAP property names, request payloads, configured endpoints, middleware, GRN/SES posting targets, cancellation rules, or existing approval protections.

## Verification

- Add focused tests proving identical fields for DMR/DSR/DER, correct saved receipt types, draft isolation, attachment finalization and permission boundaries.
- Run the existing DMR entry, OCR, attachment, approval and posting regressions.
- Exercise signed-in DMR, DSR and DER creation with simulated SAP responses on desktop and mobile; confirm one create request per save, correct type history, invoice readback and no unauthorized type switching. No live SAP writes.

## Deployment scope

Frontend changes plus the new ordered database migrations. No middleware change is expected; exact file and migration names will be listed after implementation.
