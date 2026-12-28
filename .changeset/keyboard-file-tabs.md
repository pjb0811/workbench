---
'@jbpark/workbench': minor
---

File tabs follow the WAI-ARIA tabs pattern with manual activation. One tab is in the Tab order at a time; Left and Right move focus between tabs and wrap, Home and End jump to the ends, and Enter or Space activates the focused tab. Delete or Backspace closes the focused tab through `onBeforeCloseTab`, then focuses the new active tab. Alt+Shift+Left/Right (Option on a Mac) moves the focused tab one place and announces its new position through a polite live region, `[data-workbench-tabs-status]`. The close buttons leave the Tab order but stay clickable. The editor sits in a new `[data-workbench-panel]` wrapper with `role="tabpanel"`, labelled by the active tab; inline styles keep it a flex column, so stylesheets that size `[data-workbench-editor]` inside `[data-workbench-main]` keep working.
