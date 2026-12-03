# Rename Gate ID to DMR No on GRN and Service Entry

## Screen changes
- On **Create GRN — Post Mat Doc Against DMR**, rename the Selection field to **DMR No** and update its search placeholder, loading, empty-result and not-found wording.
- Show result counts as **1 DMR found** and **N DMRs found**. Keep GRN's existing “eligible” wording for an empty eligible-result search.
- Use **DMR No** in GRN validation messages and in the Post GRN / Cancel GRN confirmation details; preserve the existing Gate ID value, action and line-item count.
- Apply the same Selection and search wording on **Service Entry Sheets**, and rename its visible sheet-list column from **Gate ID** to **DMR No**.

## Keep unchanged
- Keep every saved API name unchanged, including **Update DMR Based on Gate ID** and **Get GRN Gate IDs By PO Number**.
- Do not rename SAP properties, stored configuration keys, URL placeholders or payload fields such as `gate_id`, `GateId` and `{gate_id}`.
- Leave other screens unchanged, including All DMR, All Mat Doc, All PO List, New DMR Entry and Update DMR. Keep distinct wording such as **Gate Entry No**, **Gate Date**, **Gate Time** and the receipt's **Security Gate Entry No. & Date**.
- Do not change PO search, single-result auto-selection, Gate data hydration, posting/cancellation behavior, receipts or refresh behavior.

## Technical details
- Update the GRN Selection card, shared GateSearch presentation used by GRN and Service Entry, Service Entry Selection/list presentation, and GRN validation/result labels.
- Keep this as a display-only rename; do not rewrite saved SAP API settings or migrate stored data.
- Update focused test selectors and assertions from Gate ID to DMR No without changing the underlying mocked SAP identifiers.

## Verification
- Run focused GRN and Service Entry tests and check the preview build.
- In signed-in desktop and phone checks, search PO `410000810` in Create GRN and confirm **1 DMR found**, automatic selection, unchanged loaded data and the **DMR No** label.
- Check Service Entry PO search, Selection, empty/multiple-result wording and the draft sheet-list heading.
- Check GRN confirmation wording with mocked responses only; perform no live SAP writes.
