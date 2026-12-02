# Keep the GRN confirmation matching your screenshot

## Requested result
Simplify the posting confirmation in **Create GRN — Post Mat Doc Against DMR** to show only Gate ID and line item count, with **Yes** and **No** buttons. Leave **Screen values** and **Configured JSON** removed from the settings choices.

## Confirmation contents
- Question icon and a short title: **Post GRN?**
- Show only two detail rows: **Gate ID** and **Line item count**.
- Remove **Selected payload**, **Payload source**, and **Request JSON** from this confirmation.
- **Yes** sends the selected saved payload; **No** closes the popup without posting or clearing edits.

## Technical scope
Update the GRN posting confirmation details and button labels. Add an optional cancel-button label to the shared confirmation helper, preserving its default for other screens. Do not restore the removed settings choices, alter payload selection, change success/error dialogs, or make live SAP writes.

## Verification
Check the signed-in confirmation for single and multiple items at the supplied screen size and on a phone. Verify the two detail rows and Yes/No buttons; confirm No sends nothing and preserves edits, while Yes sends the selected saved JSON unchanged using an intercepted request.
