# Make GRN serial numbers optional

## Changes
- In **Create GRN — Post Mat Doc Against DMR**, keep Serial No. editable but remove its mandatory validation and missing-value red highlighting.
- Allow posting when serial numbers are blank, provided the existing Gate ID, action, posting date, item number, and storage-location checks pass.
- Preserve the current payload structure: send `Serials: ""` when every serial is blank; when some are entered, send only those values mapped to their actual SAP item numbers (for example, `10:SN0000101`).
- Leave Cancel, Display mode, success reset, and error retention unchanged. SAP may still reject a missing serial for materials that require one; show that error without losing edits.

## Technical changes and verification
- Update the shared GRN required-input helper and the screen's validation handling.
- Add tests for all-blank and partially filled serials, correct item-number mapping, and unchanged item/storage requirements; run the focused tests.
- Verify the screen reaches posting confirmation with blank serials using an intercepted request, without posting to live SAP.
