# Make GRN serial numbers optional

## Changes
- In **Create GRN — Post Mat Doc Against DMR**, keep Serial No. editable but remove its mandatory validation and missing-value red highlighting.
- Allow posting when serial numbers are blank, provided the existing Gate ID, action, posting date, item number, and storage-location checks pass.
- Preserve the payload fields and include every item's actual SAP number in `Serials`, even when its serial is blank. Use the literal single-quoted space supplied in your example: `10:' '`. For items 10, 20, and 30 with no serials, send `Serials: "10:' ',20:' ',30:' ' "`, matching your example's trailing space. Mixed rows retain the same blank placeholder and entered serial values, for example `10:' ',20:SN0000201`. Multiple entered serials continue to repeat their item number.
- Leave Cancel, Display mode, success reset, and error retention unchanged. SAP may still reject a missing serial for materials that require one; show that error without losing edits.

## Technical changes and verification
- Update the shared GRN required-input helper and the screen's validation handling.
- Add tests matching your complete three-item payload exactly (`PostingDate: "2026-12-01"`, `StorageLocations: "10:ST00,20:ST00,30:ST00"`, `Serials: "10:' ',20:' ',30:' ' "`), plus single blank and mixed serials, multiple serials per item, correct item-number mapping, and unchanged item/storage requirements; run the focused tests.
- Verify the screen reaches posting confirmation with blank serials using an intercepted request, without posting to live SAP.
