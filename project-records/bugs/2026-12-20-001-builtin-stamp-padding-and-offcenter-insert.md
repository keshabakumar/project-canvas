# BUG-20261220-001 — Starter device stamps have oversized bounds and insert behind the Objects popover

- **Type:** Bug
- **Status:** fixed; verified
- **Severity:** medium
- **Date reported:** 2026-12-20
- **Last updated:** 2026-12-20
- **Affected version/commit:** Working tree on top of `a952809`
- **Environment:** Electron desktop renderer (Windows)
- **Reporter:** User
- **Related records:** [UPD-20261220-003](../updates/2026-12-20-003-whiteboard-object-drag-drop.md), [UPD-20261220-004](../updates/2026-12-20-004-compact-devices-inline-editing-edge-cables.md)

## Summary

Built-in starter device icons looked padded inside their selection box, and clicking an item in the Objects library inserted it near the top-left behind the open library popover instead of in the visible canvas center.

## Steps to reproduce

1. Open a Whiteboard page and open the Objects library.
2. Click the built-in **Router** (or another starter device) to insert it.
3. Observe where it appears and, after closing the library, inspect the selected icon's dashed selection box and label spacing.
4. Insert additional devices and compare the spacing between the artwork and the selection handles.

## Expected behavior

- The element bounds hug the visible artwork with only a few pixels of padding, so selection handles and labels sit close to the icon.
- Clicking an object inserts it in the middle of the visible canvas, not underneath the open Objects popover.

## Actual behavior

- Built-in SVGs use a square 64x64 canvas while most icon artwork occupies a smaller area. Scaled into an 84x84 element plus a 6px selection pad, this leaves large empty margins on all sides.
- `placeImageOnCanvas` used fixed screen coordinates (`160`, `100`), which are covered by the 288px-wide Objects popover.

## Evidence

User-provided screenshot of a selected "Router 3" showing the icon surrounded by excess whitespace inside the dashed selection box.

## Root cause

- `packages/whiteboard/src/object-library.ts` renders starter SVG icons inside a square `viewBox="0 0 64 64"` without tightening transparent margins.
- `packages/whiteboard/src/index.tsx` computed insertion position with fixed screen offsets instead of the visible viewport center.

## Fix

- Added `packages/whiteboard/src/image-trim.ts`: scans rendered RGBA pixels for visible alpha bounds, then rewrites the SVG root `viewBox`/`width`/`height` to a tight vector crop with 1px source padding.
- `trimBuiltInSvg` caches trimmed SVGs and falls back to the original image if trimming fails.
- Starter devices are trimmed on insertion and sized through `computePlacedImageSize`; labeled built-in devices default to a compact max dimension of `44px` (`BUILT_IN_OBJECT_MAX_DIMENSION`), while uploaded unlabeled images keep the larger 240/64/48px rules.
- Click insertion now centers the object in the canvas area not covered by the Objects popover (up to 306px inset), with a small centered stagger for repeated inserts.

## Files changed

- `packages/whiteboard/src/object-library.ts`
- `packages/whiteboard/src/object-library.test.ts`
- `packages/whiteboard/src/image-trim.ts` (new)
- `packages/whiteboard/src/image-trim.test.ts` (new)
- `packages/whiteboard/src/index.tsx`

## Verification

- [x] `pnpm test` — 85 tests passed across 14 files (includes image-trim, object-library, network-labels, text-layout, and engine tests)
- [x] `pnpm typecheck` — 16/16 tasks successful
- [x] `pnpm build` — 9/9 tasks successful (existing Vite large-chunk warning only)
- [x] Electron renderer probe confirmed alpha scanning of the Router SVG data URL works (`128×128`, opaque pixels `x=13..114, y=21..104`)
- [x] Electron visual check: Cloud inserted at `44×31`, Router at `44×36`, selection bounds hugged the artwork with labels close beneath, and click insertion centered in the visible canvas to the right of the Objects popover

## Regression risk

- SVG trimming relies on renderer canvas alpha scanning; failures fall back to the original SVG.
- Custom uploaded images are intentionally not trimmed.
- Existing elements already saved in projects keep their previous bounds until reinserted.

## Follow-up

Runtime click insertion and compact bounds are verified. HTML5 drag-and-drop from the Objects library tile onto the canvas remains tracked in UPD-20261220-003. If uploaded images also need trimming, track that separately.
