# Make GRN serial numbers optional

## Changes
- In **Create GRN — Post Mat Doc Against DMR**, keep Serial No. editable but remove its mandatory validation and missing-value red highlighting.
- Allow posting when serial numbers are blank, provided the existing Gate ID, action, posting date, item number, and storage-location checks pass.
- Preserve the payload fields and include every item's actual SAP number in `Serials`, even when its serial is blank: a blank item 10 sends `Serials: "10:"`; mixed rows send, for example, `Serials: "10:,20:SN0000201"`. The empty value follows the colon without literal quote characters. Multiple entered serials continue to repeat their item number.
- Leave Cancel, Display mode, success reset, and error retention unchanged. SAP may still reject a missing serial for materials that require one; show that error without losing edits.

## Technical changes and verification
- Update the shared GRN required-input helper and the screen's validation handling.
- Add tests for exact blank (`10:`) and mixed (`10:,20:SN0000201`) serial payloads, multiple serials per item, correct item-number mapping, and unchanged item/storage requirements; run the focused tests.
- Verify the screen reaches posting confirmation with blank serials using an intercepted request, without posting to live SAP.
