# UPD-20261220-005 — Cable Popover, Dual-Wave Wireless, Auto-Sizing Sticky Notes, Pen Brushes & Text Font Styles

- **ID:** UPD-20261220-005
- **Type:** update
- **Date:** 2026-12-20
- **Last updated:** 2026-12-20
- **Severity:** info
- **Status:** verified

## Summary

Five usability and drawing enhancements across the Whiteboard Studio and Presentation renderer:

1. **Cable selections consolidated under the `Cable` button:** Clicking `Cable` opens a dedicated `Cables & Wireless` popover beside the toolbox with all 8 link types (`Straight`, `Cross-Over`, `Fiber`, `Serial`, `Console`, `Coaxial`, `Wireless`, `VPN Tunnel`). Removed the duplicate `Cables` tab/grid from the Objects Library.
2. **Dual intersecting sinusoidal wave wireless link:** Added `sampleDualSineWaves()` and updated wireless cable rendering on canvas, Presentation slides, SVG export, and the preview icon to two opposite-phase intersecting sine waves.
3. **Auto-sizing Sticky Notes:** Added `computeStickyAutoSize()` in `text-layout.ts` and wired live growth/shrinking during typing and commit (down to `140×80` minimum).
4. **Pen writing brush styles:** Added `BrushStyle` (`ballpoint`, `calligraphy`, `fountain`, `pencil`, `marker`, `dashed`) with direction-based chisel nib width (`calligraphy`), speed-based taper (`fountain`), soft graphite texture (`pencil`), translucent marker sweep (`marker`), and dashed freehand ink (`dashed`), selectable from right-click Pen options and Properties, plus SVG export support.
5. **Text font styles:** Added `TextFontStyle` (`sans`, `serif`, `mono`, `handwriting`, `display`) plus Bold (`B`) and Italic (`I`) toggles in Properties and right-click Text options, wired into text measurement, inline `<textarea>`, canvas drawing, and SVG export.

## Affected Files

- `packages/whiteboard/src/engine.ts`
- `packages/whiteboard/src/engine.test.ts`
- `packages/whiteboard/src/index.tsx`
- `packages/whiteboard/src/object-library.ts`
- `packages/whiteboard/src/text-layout.ts`
- `packages/whiteboard/src/text-layout.test.ts`
- `apps/desktop/src/pages/PresentationPage.tsx`

## Verification

- `pnpm test`: 88/88 passed (14 files, incl. dual sine wave, SVG brush/font, and sticky auto-size tests).
- `pnpm typecheck`: 16/16 tasks passed.
- `pnpm build`: 9/9 tasks passed.
- Electron visual checks: Cable popover open (`hasDupCablesTab: false`), dual-wave wireless link with `WLAN0`/`Wi-Fi 1` badges rendered cleanly, sticky note resized dynamically from `156×96` to `116×130` on 7 lines, Pen right-click menu height clamped cleanly (`menuHeight: 540` + scrollable `maxHeight: calc(100vh - 16px)`).
