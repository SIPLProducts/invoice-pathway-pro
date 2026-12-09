# Approvers beside Review and named comments

## Confirmed current display
- The Approvals inbox shows pending approver names below the DMR details, not beside **Review**.
- The approval window lists eligible approvers by level, but Decision history identifies each commenter by a technical user ID.
- The app uses **SAP User ID or email** for sign-in. Use **SAP User ID** as the displayed username, without exposing email addresses.

## Changes
1. **Place approver details beside Review**
   - Put a clearly labelled current approver name/list immediately beside the Review button on each pending DMR row.
   - Retain the role and level, and show all eligible names when multiple people can approve that level.
   - Keep the complete level list in the Review window; do not label completed/rejected requests as awaiting approval.
   - Stack the details and controls cleanly on phones, with long names wrapping.

2. **Make comments available beside Review**
   - Add a comments icon with a “Approval comments” tooltip beside Review.
   - Clicking opens a read-only, scrollable list for that DMR showing each recorded comment, the person's **full name**, **SAP User ID**, action, level, round and date/time.
   - Include submission, approval and rejection comments, clearly distinguishing who submitted from who approved/rejected.
   - Show “No comments yet” when empty, with clear loading/error and retry states.

3. **Identify people in the Review window's history**
   - Show the same full name and SAP User ID for every history entry instead of the technical UUID.
   - Resolve each entry from its recorded actor, not from the currently assigned approver list; reassignment must not attribute an old comment to somebody else.
   - Preserve comments from inactive/deactivated users when their profile is still present. If identity is unavailable, state that honestly without hiding the comment.

## Technical details
- Extend receipt-scoped authorized reads to provide the names/SAP User IDs of recorded decision actors and their comments; return only data for requested receipts visible to the signed-in user.
- Keep existing directory restrictions, anonymous-access blocks, approval eligibility and SAP posting safeguards unchanged.
- Reuse the history display and scoped reader between the inbox comments popup and approval window, with complete history pagination and existing refresh notifications.
- Package the additive migration for the separate self-hosted Production server and document prerequisites; no middleware changes.
- No new comment-writing workflow, password/email disclosure, approval rerouting, or changes to approval/SAP actions.

## Verification
- Test exact comment-to-actor matching, multiple approvers, empty history, inactive/missing profiles and authorization.
- Verify approvers and comments beside Review, plus named history, on signed-in desktop and phone views; check long comments/names and failure/retry.
- Run focused tests and deployment-package checks; do not approve or post real DMRs as tests.