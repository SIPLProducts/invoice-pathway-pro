# Clear approval hierarchy role and person details

## Changes
- In Approval Hierarchy, show **only the role name** in each level’s role selector, such as **Approver** or **Approver 1**. Remove person names and User IDs from the selector and its options so they are not repeated.
- Show the selected role’s eligible people **only below** the selector, with explicit labels:

  **Role:** Approver · **User ID:** 0056 · **Name:** Sunil Kumar

- When a level has multiple eligible people, show one clearly labelled line per person with that person’s actual User ID and full name; do not omit anyone or substitute the example name.
- Preserve visible loading/error states and **No eligible approver assigned** warnings below the selector. Keep unavailable roles visible and unavailable choices disabled.
- Wrap the labelled details neatly on phones and keep move/delete controls unchanged.

## Scope and verification
- Presentation-only change to the hierarchy screen; keep plant filtering, eligibility, refresh, saved role IDs, level ordering, saving and SAP posting settings unchanged.
- Use the existing protected person lookup; no database or middleware changes.
- Verify with signed-in hierarchy data on desktop and phone: role-only selectors, person details below, multiple people and missing-assignment states.
- Run existing hierarchy and eligibility regression tests and check preview errors; do not save hierarchy changes or send SAP writes during verification.
