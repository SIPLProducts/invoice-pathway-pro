# Default EntryType to IN in Create DMR

## Change
- When Create DMR opens, initialize a blank EntryType field to **IN** so the value is visible before saving.
- Keep EntryType editable; if the user changes it, Save DMR must send that entered value.
- Preserve a nonblank configured default, OCR value or resumed draft value rather than overwriting it with IN.
- Apply the same initialization when form fields load from settings or are generated from response fields. Treat IN as the initial baseline, not an unsaved user edit.

## Scope and technical details
- Use a small pure helper for Create DMR header initialization, recognizing configured `EntryType` / `entry_type` names without renaming SAP properties.
- Reuse it for initial header state, response-field generation and draft baseline initialization; leave subsequent edits untouched.
- Do not add an unconfigured SAP field or change the existing deep-insert fallback, request allowlists, DSR/DER behavior, middleware, database or saved API settings.

## Verification
- Test blank EntryType opens with IN, explicit configured values remain intact, and a user-edited value reaches the actual outgoing request.
- Test OCR/draft preservation and response-field initialization.
- Run the relevant Create DMR and payload regressions, then check the visible default and edit/save flow using simulated SAP responses without live SAP writes.
