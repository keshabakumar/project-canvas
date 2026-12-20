# UPD-20261220-003 — Drag-and-drop object library onto the whiteboard canvas

- **Type:** Update
- **Status:** completed; library drag/drop visual check pending
- **Severity:** info
- **Date:** 2026-12-20
- **Last updated:** 2026-12-20
- **Affected area:** Whiteboard Objects library and canvas insertion
- **Version/commit:** Working tree on top of `a952809`
- **Related records:** [BUG-20261220-001](../bugs/2026-12-20-001-builtin-stamp-padding-and-offcenter-insert.md), [UPD-20261220-004](./2026-12-20-004-compact-devices-inline-editing-edge-cables.md)

## Summary

Uploaded objects and starter device stamps can now be dragged from the Objects library directly onto the whiteboard canvas and dropped at the pointer position. Click insertion continues to work and now places objects in the visible canvas center.

## Changes

- Made uploaded and starter object-library tiles draggable with a grab cursor, custom drag payload, and icon drag preview.
- Added canvas `dragover`/`drop` handlers that convert the drop point through the current pan/zoom transform and center the placed object at the pointer.
- Kept starter device auto-numbering and selection-on-insert behavior for both click and drop.
- Clicking an object now centers it in the visible canvas area excluding the open library popover, with a gentle centered stagger for multiple inserts.
- Starter SVGs are trimmed to their visible artwork before insertion (see related bug record).

## Compatibility and migration

No schema or stored-project migration required. Existing projects load unchanged. Newly inserted starter devices store the tightened SVG data URL instead of the padded one.

## Files changed

- `packages/whiteboard/src/index.tsx`
- `packages/whiteboard/src/image-trim.ts` (new)
- `packages/whiteboard/src/image-trim.test.ts` (new)

## Verification

- [x] `pnpm test` — 85 tests passed across 14 files
- [x] `pnpm typecheck` — 16/16 tasks successful
- [x] `pnpm build` — 9/9 tasks successful (existing Vite large-chunk warning only)
- [x] Electron visual check: Objects library click inserted Cloud at the compact `44×31` size centered right of the open popover, with snug bounds and label spacing
- [ ] Electron visual check: native HTML5 drag-and-drop of built-in/uploaded Object tiles onto the canvas and pointer-centered drop placement

## Follow-up

Click insertion and compact bounds are verified. Run the native library-to-canvas drag-and-drop visual check and mark this record fully verified if drop placement and auto-numbering behave as expected.
