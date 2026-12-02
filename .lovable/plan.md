# Keep the GRN confirmation matching your screenshot

## Requested result
Keep the posting confirmation in **Create GRN — Post Mat Doc Against DMR** displayed like the attached screenshot, while leaving **Screen values** and **Configured JSON** removed from the settings choices.

## Confirmation contents
- Question icon and title: **Post GRN for Gate [selected Gate ID]?**
- Details in this order: **Gate ID**, **Item lines**, **Selected payload**, **Payload source**, and **Request JSON**.
- Show **Single line item** for one actual item and **Multiple line items** for two or more.
- Show the exact selected saved JSON, including your configured `1/2/3` or `10/20/30` prefixes, without substituting screen values.
- Retain **Yes, post** and **Cancel**, readable wrapping, and scrolling for long requests.

## Technical scope
The existing GRN confirmation already supplies these details through the shared SweetAlert helper. Verify it against the screenshot after the settings-choice change; make only GRN-specific presentation corrections if needed. Do not restore the removed settings choices, alter payload selection, change other dialogs, or make live SAP writes.

## Verification
Check the signed-in confirmation for single and multiple items using intercepted requests, including a saved `10/20/30` payload. Confirm Cancel sends nothing and check the popup at the supplied screen size and on a phone.
