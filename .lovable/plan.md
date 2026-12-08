# Fix All DMR GRN reprint after cancellation and reposting

## What is confirmed
- The screenshot shows the printer icon; clicking it fails with “SAP returned multiple Material Documents for this DMR.” This is a document-selection problem, not a missing button.
- DMR **2007260079** has saved successful posting **5000001844 / 2026**. Its history includes earlier GRNs **5000001837** and **5000001839**, with verified reversals **5000001838** and **5000001842**, respectively.
- The current reprint helper excludes cancellation-document rows but does not exclude original documents referenced by those cancellations. It then blocks whenever more than one original document remains.
- The exact current SAP lookup rows have not yet been inspected, so the specific live discrepancy still needs confirmation.

## Changes
1. Read all pages of the existing configured **Get Material Documents By Gate ID** lookup for 2007260079 and compare its original/reversal references with the saved posting. Use reads only; do not cancel, post, or change the receipt.
2. Correct the shared reprint document selection:
   - Match the exact DMR number and complete Material Document/year references.
   - Group repeated item rows under the same document/year.
   - Exclude cancellation documents and originals whose exact document/year is referenced by a cancellation for this DMR.
   - Select only one remaining, unambiguous active GRN. For this receipt, verify whether that is **5000001844 / 2026**; do not choose it solely because it is the newest saved number.
   - Keep blocking when SAP evidence is incomplete, conflicting, includes an unsupported reversal-of-reversal, or leaves multiple active documents. Never guess by date or highest document number.
3. Open the existing GRN print form using that SAP document and the successful saved request matching its document/year, preserving DMR details, submitted quantities, storage locations and dates. Never use an older cancelled request for the new GRN.
4. Keep the printer icon and tooltip in the All DMR three-dot menu. Replace the long error notification with a short **GRN reprint unavailable** summary and an information icon containing the precise reason and next step, following the existing message style.

## Verification
- Add tests for original → cancellation → repost, repeated item rows, multiple cancellation/repost cycles, exact-year matching, unrelated Gates, conflicting evidence, missing documents and genuinely multiple active GRNs.
- Confirm the reprinted document and saved quantities belong to the active posting, not a cancelled predecessor.
- Exercise All DMR → three dots → Reprint GRN → print preview on signed-in desktop/mobile with intercepted SAP responses. Print, Close and retry must send zero SAP writes.
- Verify the real read-only lookup for 2007260079 if available; report explicitly if live SAP access prevents confirmation.

## Technical scope
Limit changes to reprint selection, its tests, and reprint error presentation. Preserve existing SAP endpoints, pagination/transport, posting and cancellation safeguards, approval rules, permissions, and receipt records. No live SAP writes or database changes.
