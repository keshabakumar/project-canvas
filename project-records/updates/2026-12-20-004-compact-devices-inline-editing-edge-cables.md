# UPD-20261220-004 — Compact device defaults, inline network label/interface editing, and edge-attached cables

- **Type:** Update
- **Status:** completed; visual verification passed
- **Severity:** info
- **Date:** 2026-12-20
- **Last updated:** 2026-12-20
- **Affected area:** Whiteboard device placement, device/interface editing, cable geometry and Layers panel names
- **Version/commit:** Working tree on top of `a952809`
- **Related records:** [BUG-20261220-001](../bugs/2026-12-20-001-builtin-stamp-padding-and-offcenter-insert.md), [UPD-20261220-003](./2026-12-20-003-whiteboard-object-drag-drop.md), [BUG-20261220-002](../bugs/2026-12-20-002-text-tool-editor-background-and-sizing.md)

## Summary

Starter devices now default to a compact ~44px longest dimension matching the user's reference, device names and cable interface numbers can be edited directly on the canvas (as well as in Properties), and connected cable endpoints snap to device image edges instead of the image centers.

## Changes

- Added `BUILT_IN_OBJECT_MAX_DIMENSION = 44` and `computePlacedImageSize` handling in `packages/whiteboard/src/object-library.ts`; labeled built-in stamps fit within 44×44 while preserving aspect ratio, and uploaded unlabeled images keep the prior larger default sizes.
- Added direct inline editing on the canvas:
  - double-click a device image or its label to rename the device; Enter/blur commits as one undo step and persists, Escape cancels; empty names hide the label and non-empty renames enable it.
  - double-click a cable From/To interface badge to edit that interface inline; double-clicking a short badge-less cable body opens Properties.
- Added `packages/whiteboard/src/network-labels.ts` for device label/badge anchor transforms and rotation/flip-aware hit testing.
- Centralized label geometry (`DEVICE_LABEL_OFFSET_Y = 13`) and added `getElementEdgePoint(el, toward)` in `packages/whiteboard/src/engine.ts`; `syncConnectedCables` keeps connected endpoints on device edges after drag, resize, rotate, geometry property changes, and project load.
- `parseInitialElements` runs `syncConnectedCables` so previously saved center-attached cables migrate to edge attachment on load.
- Cable layer names now use `cableLayerName()` (`<shortLabel> (<src> ↔ <dst>)`) and refresh when interfaces or cable type change; Properties inputs gained clearer labels/hints for device names and cable interfaces.
- Preserved object-library click/drag placement, starter label auto-numbering, and single-step undo/persistence behavior.

## Compatibility and migration

- No schema change is required; existing scenes load through `parseInitialElements`, which snaps cables connected to known devices onto the current device edges.
- Existing built-in devices keep their saved geometry; the compact 44px default applies to newly inserted starter devices.
- Interface strings remain optional and editable on cable elements.

## Files changed

- `packages/whiteboard/src/index.tsx`
- `packages/whiteboard/src/engine.ts`
- `packages/whiteboard/src/engine.test.ts`
- `packages/whiteboard/src/network-labels.ts` (new)
- `packages/whiteboard/src/network-labels.test.ts` (new)
- `packages/whiteboard/src/object-library.ts`
- `packages/whiteboard/src/object-library.test.ts` (new)

## Verification

- [x] `pnpm test` — 85 tests passed across 14 files (includes 16 engine, 4 network-labels, 3 object-library tests)
- [x] `pnpm typecheck` — 16/16 tasks successful
- [x] `pnpm build` — 9/9 tasks successful (existing Vite large-chunk warning only)
- [x] Electron visual check: Cloud inserted at `44×31`; Router at `44×36`; Router dragged and landed at the pointer position
- [x] Electron visual check: device renamed inline from image (`Edge Cloud`) and again by double-clicking its label (`Core Cloud`), with the updated label rendered
- [x] Electron visual check: cable endpoints landed on image edges, not centers — Cloud right edge world `(755, 252.7)` / client `(797, 320.7)`, Router left edge world `(957, 318.8)` / client `(999, 386.8)`
- [x] Electron visual check: double-clicked the To-port badge (`Edit To port`), changed `Gi0/0` to `Gig0/9`, and confirmed the badge and Layers panel text updated (`Straight (Gi0/0 ↔ Gig0/9)`, `Router 1`, `Core Cloud`)

## Follow-up

- Optional: add a point-to-point edge test for rotated/flipped connected devices in `engine.test.ts` if more coverage is desired.
- Native HTML5 library-to-canvas drag/drop visual verification remains tracked in UPD-20261220-003.
