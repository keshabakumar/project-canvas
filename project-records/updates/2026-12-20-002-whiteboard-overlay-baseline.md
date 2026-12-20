# UPD-20261220-002 — Whiteboard minimap, popover sizing, and Redo button

- **Type:** Update
- **Status:** completed; visual verification pending
- **Severity:** info
- **Date:** 2026-12-20
- **Last updated:** 2026-12-20
- **Affected area:** Whiteboard canvas and floating annotation toolbar
- **Version/commit:** `a952809`
- **Related records:** None

## Summary

Completed the whiteboard minimap, fixed the annotation toolbar popover being clipped at the top, and added a direct Redo button to the floating annotation pill.

## Changes

- Added per-page minimap in the whiteboard bottom-right with page label, zoom, scene overview, viewport indicator, and click/drag navigation.
- Added `ResizeObserver` viewport tracking and reduced the properties/layers panel max height to avoid overlap.
- Added measured popover sizing through IPC so the Electron toolbar window expands to fit its content.
- Added direct Redo next to Undo and removed the duplicate Redo item from the More menu.
- Added minimap geometry tests.

## Compatibility and migration

No data migration required. Existing whiteboard pages continue to load normally.

## Files changed

See `git show --stat a952809`.

## Verification

- [x] `pnpm test` — 63 tests passed across 10 files
- [x] `pnpm typecheck` — 16/16 tasks successful
- [x] `pnpm build` — passed in the prior session
- [ ] Runtime visual check of minimap per page, Draw popover, and Redo button

## Follow-up

Run the pending visual smoke test in Electron. Log any defect or regression in this folder.
