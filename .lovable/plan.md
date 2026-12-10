# Remove repeated Plant labels

The navigation Plant dropdown currently renders every option as `Code · Name`.

- Show **2007** once when the plant name matches its code, ignoring surrounding spaces.
- Show only the code when the name is blank.
- Keep **Code · Name** when the name is genuinely different.
- Apply the same label to the selected value and dropdown options.
- Preserve assigned plants, Role selection, permissions and plant-specific data filtering; this is a display-only change.

## Verification
Test matching, blank and distinct names, then check the selected Plant and its dropdown in the navigation bar.

## Technical details
Use a small label formatter in the workspace selector with focused tests; do not modify stored plant records or selection identifiers.
