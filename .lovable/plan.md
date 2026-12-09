# Select a specific approver at each level

## Requested change
Choose **one person per approval level**, so having two or three users with the same Approver role does not make the assignment unclear.

## Approval Hierarchy
- Replace each level's role-only dropdown with one **Approver user** dropdown that directly lists eligible users for the selected plant.
- Show **User ID · Name · Role** in the options so similar names are distinguishable. If a user has multiple eligible roles, keep each user/role choice explicit.
- Below the dropdown, show only the selected person: **Role: Approver · User ID: 0056 · Name: Sunil Kumar**.
- Require an explicit person selection before saving. Do not automatically choose someone when several people qualify.
- Allow the same role at multiple levels with different selected people; prevent assigning the same person twice in one hierarchy.
- For example, select Sunil at Level 1 and another user with the same Approver role at Level 2, then apply both selections with **Save hierarchy**.
- Moving or removing a level moves or removes its role and person together.
- If a selected person becomes unavailable, keep the saved assignment visible with a warning; never silently replace them.

## Who can approve
- For newly submitted requests, only the selected person at the current level can approve or reject, provided their account, plant assignment and permissions remain valid.
- Update Review, the Approvals inbox and Approver matrix to show the selected person, current stage and next selected approver consistently.
- Keep comments and “Approved by” tied to the actual recorded decision author.
- Saving a hierarchy affects new submissions and new approval rounds, not requests already in progress. Existing role-based requests retain their original routing and are clearly labelled as role-based; do not silently pick a person for them.
- Existing hierarchies remain visible, but must have people selected before they can be saved or used for a new person-assigned submission.

## Technical details
The inspected hierarchy screen currently saves role IDs only, and the packaged approval engine checks eligibility by plant and role. A selector alone would not enforce a person-specific assignment.

- Add per-level user IDs alongside role IDs in hierarchy storage and receipt approval snapshots, using internal account IDs rather than names or SAP display IDs as identity keys.
- Extend the protected plant-scoped people lookup to return account IDs; preserve its authorization restrictions.
- Validate role/person pairs server-side on hierarchy save and new-round submission. Snapshot both together, retaining atomic approval actions, round checks and plant verification.
- Add receipt-scoped eligibility checks for person-assigned requests. Update all consumers, including posting authorization, without widening existing permissions or changing SAP payloads, transport or posting behavior.
- Preserve legacy role-only snapshots through an explicit compatibility path; never allow another user with the same role to act on a person-assigned request.
- Package the additive database migration with the Production backend SQL copies and checksum updates. No middleware changes.

## Verification
- Test two or three eligible users sharing a role: only the selected user can approve the assigned level; the others are denied server-side.
- Test repeated roles with distinct people, duplicate-person rejection, missing/inactive users, stale decisions, level reorder, snapshot preservation and new-round assignments.
- Verify inbox, Review and matrix identities agree, including leading-zero User IDs, comments and completed decisions.
- Check desktop and phone layouts and the existing approval/posting authorization regressions. Do not send live SAP writes or alter real approval decisions during verification.
