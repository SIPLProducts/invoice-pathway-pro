# Rename Update DMR to Change DMR

- Rename **Update DMR** to **Change DMR** in the DMR side menu and the screen heading.
- Keep the existing page address, permissions, SAP API names, and header/item editing behavior unchanged.
- Verify the menu displays **Change DMR** and opens the screen with the matching heading.

## Technical scope
Label-only changes in `src/components/AppShell.tsx` and `src/pages/DMRUpdate.tsx`.