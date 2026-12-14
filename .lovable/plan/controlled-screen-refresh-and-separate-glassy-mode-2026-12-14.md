# Controlled screen refresh and separate Glassy mode

## Confirmed refresh behavior

- Ordinary Dashboard filter clicks and typing make no API requests.
- A shared watcher checks approval and posting records every 10 seconds. More importantly, browser focus or returning to a visible tab forces subscribed screens to reload even when nothing changed.
- A signed-in read-only reproduction recorded 16 requests from one focus event, including five SAP reads. Approval Hierarchy also has its own 10-second approver-details refresh.

## What you will get

### Load data only at useful times

- Load screen data when the screen is opened during navigation and when its existing Plant, Role, or data-selection inputs genuinely require a new read.
- Keep the existing Refresh buttons as the explicit way to fetch fresh data while remaining on a screen. One click starts one intended refresh, without duplicate requests.
- Remove the 10-second approval/posting polling, focus-driven reloads, visibility-driven reloads, and Approval Hierarchy’s separate automatic approver reload.
- Keep immediate updates after a real local workflow action, such as approval, posting, cancellation, registration, or receipt editing, including the existing same-browser tab notification. Other users’ changes appear when they open the screen or choose Refresh.
- Do not reload the whole browser application. Preserve local filters, table page, scroll position, open dialogs, and unsaved form behavior; continue cancelling stale reads when leaving a screen.
- Prevent incomplete Dashboard values from causing a blank screen: missing approval/status text will have a safe display fallback instead of calling string methods on an empty value.

### Separate Light and Glassy choices

- Keep the current Light mode unchanged and default. Add a compact Appearance choice in the top bar with **Light** and **Glassy** options, and remember the choice in that browser. No account-setting migration is needed.
- In Glassy mode, use the reference’s soft aqua, lavender, and peach accents, especially across the top bar and its controls. Add translucent surfaces, subtle background color, backdrop blur where supported, readable borders, and restrained shadows.
- Give cards complete borders on all four sides, including Dashboard filters, totals, posting panels, charts, tables, and shared content cards. Retain comfortable spacing and the existing responsive layouts.
- Extend the same glass treatment to popovers, dropdowns, dialogs, and major worklist panels so the mode feels consistent rather than changing only the Dashboard.
- Preserve the Rithwik teal branding, existing action-button gradients, status meanings, compact table cells, bottom-only form-field styling, validation colors, and print layouts. Light mode, data values, permissions, and workflows remain unchanged.

## Technical details

- Simplify `src/lib/receiptUpdates.ts` into event-driven workflow notifications without database timers or focus/visibility listeners; update its subscribers and tests without changing mutation calls or authorization.
- Remove the independent timed/focus refresh in `src/pages/admin/ApprovalHierarchyTab.tsx`; retain its explicit approver-details Refresh button.
- Add a small appearance provider/control using the existing theme tooling, with a `glassy` root theme distinct from the current light and dark token sets. Define all new colors, gradients, surfaces, borders, and shadows as semantic tokens in `src/index.css` and shared component variants.
- Replace edge-only Dashboard card borders with complete borders in the relevant shared/dashboard presentation classes. Do not alter configured SAP endpoints, payloads, middleware, database functions, or screen permissions.
- Harden the Dashboard cell renderer against absent optional values and add a regression test for the observed runtime error.

## Verification

- Add tests proving idle time, focus, and visibility changes cause no workflow reload, while local workflow notifications and explicit Refresh still work.
- Run Dashboard, All DMR, All Mat Doc, Approvals, Approval Hierarchy, posting, cancellation, navigation, and appearance regressions.
- In a signed-in intercepted browser check, confirm ordinary clicks/typing, focus, tab visibility, and an idle interval produce no SAP reads; opening a screen and clicking Refresh each produce the intended reads.
- Review Light and Glassy screenshots at the current desktop size and on mobile for Dashboard, All DMR, Create DMR, and administration cards. Verify complete card borders, readable controls, persisted appearance, no horizontal overflow, no runtime errors, and no live SAP writes.

## Deployment scope

Frontend-only changes. No migration, middleware, backend-function, or saved SAP-setting update is required; exact files will be listed after implementation.