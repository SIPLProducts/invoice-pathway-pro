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
   - **Reprint the latest successful posting**, using the current successful posting record and its exact SAP-returned document/year. For 2007260079, the current saved reference is **5000001844 / 2026**; confirm that exact document is present and not reversed in SAP before opening the form.
   - Older documents must not block reprinting when the latest successful posting identifies one exact, SAP-confirmed active document. Never choose by the largest document number or the entered Posting Date.
   - If no successful saved posting identifies the target, allow reprint only when SAP supplies one unambiguous active document. Keep blocking when the target is missing, reversed, conflicting, has unsupported reversal-of-reversal evidence, or cannot be identified safely.
3. Open the existing GRN print form showing the **latest successfully posted Material Document and year**, with the successful saved request matching that exact reference, preserving DMR details, submitted quantities, storage locations and dates. Never use an older cancelled request or fall back to an older document when the latest target cannot be verified.
4. **Reprint visibility:** keep the printer icon and tooltip in the All DMR three-dot menu only for DMR rows whose SAP status is **GR POSTED** or **SES POSTED** (ignoring casing and surrounding/repeated spaces). Hide it for cancelled, empty, open or any other status, even if an old document number remains on the row. Use the same eligibility rule in the click handler so stale rows cannot bypass it. SES POSTED uses the existing DMR/GRN print form and requires a genuine Material Document; this does not introduce a separate SES print form or invent a Material Document from an SES number.
5. Replace the long error notification with a short **GRN reprint unavailable** summary and an information icon containing the precise reason and next step, following the existing message style.

## Verification
- Add tests for original → cancellation → repost, repeated item rows, multiple cancellation/repost cycles, exact-year matching, unrelated Gates, conflicting evidence and missing documents. Verify the latest saved successful posting is selected even with older SAP documents present; multiple active documents without a safely identified latest posting must remain blocked.
- Confirm the reprinted document and saved quantities belong to the active posting, not a cancelled predecessor.
- Add separate eligibility tests: GR POSTED shows Reprint; SES POSTED shows Reprint; cancelled and blank statuses hide it even with an old document; open/other statuses hide it. Preserve existing receipt-type restrictions.
- Exercise All DMR → three dots → Reprint GRN → print preview on signed-in desktop/mobile with intercepted SAP responses. Print, Close and retry must send zero SAP writes.
- Verify the real read-only lookup for 2007260079 if available; report explicitly if live SAP access prevents confirmation.

## Technical scope
Limit changes to reprint selection, its tests, and reprint error presentation. Preserve existing SAP endpoints, pagination/transport, posting and cancellation safeguards, approval rules, permissions, and receipt records. No live SAP writes or database changes.
