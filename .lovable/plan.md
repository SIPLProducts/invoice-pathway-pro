# Enable OCR Capture for the Create DMR role

## Confirmed cause
- The Create DMR role has DMR access enabled, but **Gate Entries → View** is disabled in its saved screen permissions.
- OCR Capture uses that separate permission for its menu entry, page access, and server-side extraction check. This is why OCR Capture is missing even though Create DMR appears.

## Smallest safe change
1. Enable **View** for **Gate Entries** on the existing **Create DMR** role. This is the permission currently used by OCR Capture.
2. Leave every other permission, role assignment, plant assignment, approval setting, and SAP integration unchanged. Do not automatically give OCR access to every role that can create DMRs.
3. Sign out and sign back in with the affected account to reload its permissions.

The same change can be made by an administrator in **Admin Module → User Management → Screen Permissions**, selecting **Create DMR** and enabling **Gate Entries → View**.

## Verification
- Read back the saved permission and confirm only the intended permission changed.
- Check that OCR Capture appears under DMR and opens for an account with this role.
- Verify the server-side permission check accepts this role and still rejects accounts without OCR permission, without running paid OCR or making SAP writes.

## Technical scope
This is a targeted saved-permission update, not a change to the application's access rules. Keep the existing `gate_entries` identifier and server-side authorization; no changes to SAP endpoints, payloads, or authentication.
