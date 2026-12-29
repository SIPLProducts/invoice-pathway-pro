# Invoice-led OCR and reliable extraction

## Goal
Keep the actual invoice lines in Create DMR, DSR and DER, supplement them with relevant PO information, and make OCR failures understandable in Quality and Production.

## Confirmed findings
- The owner confirms the complete original invoice has 47 item rows. The supplied cleaned PDF is incomplete; it cannot verify the full 47-row case.
- The current OCR PO merge builds editable rows from every SAP PO item. This can replace the invoice table with unrelated PO rows.
- Current matching uses Material and/or PO Item, not invoice descriptions.
- The OCR function returns a generic error for unexpected failures. The capture screen displays the invocation error instead of reading the returned error body.
- Current provider parsers do not explicitly reject output-limit completion states. These observations do not establish the cause of Quality failures or Production first-attempt failures.

## 1. Establish the extraction failure
- Obtain the failed request’s function logs from Quality and the first failed Production attempt, with credentials and invoice contents redacted.
- Check the selected provider/model, configured credentials, key-decryption readiness, provider response status, transport failures and parsing/completion state.
- Fix the confirmed cause rather than assuming an error means missing credentials or truncated output.
- Add safe diagnostic categories and a request reference, without logging keys, base64 files or full extracted content.
- Show clear returned error messages on the OCR screen. Keep uploaded pages available after failure.

## 2. Keep invoice rows as the editable table
- For OCR flows, use one editable row per extracted invoice line in the original order. Do not append unrelated PO rows.
- For the owner's example of 96 PO rows and 47 invoice rows for the same PO, display the 47 invoice rows with their matching PO details, not all 96 PO rows. The displayed count follows the actual invoice, not a fixed number.
- Preserve invoice descriptions, invoice quantities and line values, including repeated invoice lines.
- Match by explicit PO number/item and material identity first. When identifiers are absent, allow a unique normalized exact description match within the selected PO. Do not use fuzzy similarity to silently assign a different material.
- Fill missing supporting fields from the uniquely matched PO row. Use its UOM, PO Quantity and Open Qty without converting invoice quantities.
- Keep unmatched or ambiguous invoice lines visible and clearly marked for review. Require the existing required fields and a verified PO assignment before saving unresolved rows; never discard them or invent a PO item.
- Preserve reviewed edits across repeated lookups without associating them by PO response position.
- Leave manual non-OCR PO population and Change/Display/All DMR unchanged.

## 3. Protect complete extraction
- Strengthen extraction instructions to include every visible item on every uploaded page in order, preserving repeated descriptions rather than merging them.
- Inspect provider completion states and reject truncated, malformed or missing structured output instead of presenting it as a complete success.
- Choose output limits supported by the configured model and test long structured responses. If the full document exceeds those limits, introduce ordered page-wise extraction with a single reconciled header and no duplicated boundary rows.
- Do not hardcode 47 as an application-wide expected count, manufacture missing rows, or automatically retry chargeable requests without a bounded, justified policy.

## 4. Preserve existing rules
- Retain the sheet’s 30-column sequence and six required fields.
- Compare only ACCEPTED QTY with SAP Open Qty, summing repeated rows assigned to the same PO item. Do not limit Invoice Quantity by Open Qty.
- Keep original invoice totals visible and distinct from taxes/payable totals, without allocating unassigned totals to SAP lines.
- Preserve the configured SAP write contract, plant scope, permissions and original private attachments.
- No database schema or middleware changes are planned.

## 5. Verification
- Unit tests: 10 invoice materials versus a larger PO returns exactly the 10 invoice rows; unrelated materials excluded; exact description fallback; ambiguous duplicate descriptions; repeated invoice rows; missing matches; reordered PO responses; repeated lookup preserving edits; UOM and quantity rules; invoice totals and payload isolation.
- Add the specific 47-invoice-row versus 96-PO-row case, with matches by material code and unique description, verifying invoice order, quantities and values remain intact and unrelated PO rows are excluded.
- OCR tests: malformed JSON, missing output, output-limit states, provider/transport errors, safe user messages, and successful long responses.
- Signed-in preview checks for DMR/DSR/DER with simulated OCR and PO responses, including failed extraction followed by successful retry, with no SAP writes.
- Verify the actual 47-row extraction and descriptions once the complete original PDF is supplied. Obtain permission before sending that file to the configured AI provider for testing.
- Quality/Production live checks require their logs and deployment; preview checks alone cannot certify those servers.

## Technical scope
- Update the shared pure invoice-to-PO helpers and scoped OCR merge in `src/lib/receiptValidation.ts` and `src/pages/DMRNew.tsx`.
- Update safe OCR error handling in `src/components/OcrCaptureCard.tsx`, `supabase/functions/ocr-invoice/index.ts` and shared LLM helpers, using the AI Gateway SDK guide before changes to managed calls.
- Add focused tests beside existing receipt and provider tests.
- Deploy the updated frontend bundle and affected OCR function/shared helpers to Quality and Production. Retain provider keys only in their existing secure server configuration.

## Needed from the owner
- The complete original 47-row PDF.
- Redacted logs from Quality’s failed extraction and Production’s first failed attempt, so their actual causes can be confirmed.
