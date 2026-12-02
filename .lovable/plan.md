# Application fullscreen control

## Requested result
- Add an icon immediately beside Notifications on the shared application header, available across signed-in screens.
- Clicking **Enter fullscreen** expands the entire application to fill the screen, including the navigation and current page.
- In fullscreen, switch the same icon to **Restore window**; clicking it returns to the normal browser view. Escape also restores the view.
- Preserve the current page, entered values, navigation and existing button styling when switching views.

## Browser limitation
Browsers require a user click to enter fullscreen, so automatic fullscreen on initial opening cannot be guaranteed. The application will use the available browser window on opening and offer one-click fullscreen. “Minimize” here means restoring the normal browser view; a website cannot minimize the browser to the operating-system taskbar.

## Technical details
- The notification button is in `src/components/AppShell.tsx`. Place the control next to it using the existing shared Button styling and matching icon dimensions.
- Use the browser Fullscreen API on the document root and listen for fullscreen changes so Escape and browser controls keep the icon accurate.
- Provide state-specific accessible labels and tooltips. Handle denied fullscreen requests without breaking the page; hide the control when fullscreen is unsupported or disallowed in an embedded preview.
- Do not add installation, offline support or change deployment configuration, permissions or SAP behavior.

## Verification
- Check entering and exiting fullscreen in a browser that permits it, including Escape and switching pages.
- Check header spacing at desktop and phone sizes and confirm that entered values remain intact.
- Verify that unsupported or restricted browsers remain usable without an inactive control.