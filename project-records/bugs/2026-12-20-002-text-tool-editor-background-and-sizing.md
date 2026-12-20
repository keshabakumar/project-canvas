# BUG-20261220-002 — Text tool editor had an opaque box, fixed size, and did not shrink fonts on resize

- **Type:** Bug
- **Status:** fixed; verified
- **Severity:** medium
- **Date reported:** 2026-12-20
- **Last updated:** 2026-12-20
- **Affected version/commit:** Working tree on top of `a952809`
- **Environment:** Electron desktop renderer (Windows)
- **Reporter:** User
- **Related records:** [UPD-20261220-004](../updates/2026-12-20-004-compact-devices-inline-editing-edge-cables.md)

## Summary

Editing a whiteboard text object showed an opaque light box over the canvas, the box did not grow or shrink with the typed content, and resizing a text box smaller did not reduce its font to fit.

## Steps to reproduce

1. Open a Whiteboard page and select the Type tool.
2. Click the canvas and type multiple lines.
3. Observe the inline editor background/size, commit the text, then resize the text box smaller.

## Expected behavior

- The inline editor is transparent and blends into the canvas.
- The text box expands or contracts to fit the current content while typing.
- Resizing a text box smaller fits the font size down so the text stays inside the box.

## Actual behavior

- The editor rendered an opaque white background/border.
- The box stayed at a fixed initial size regardless of typed lines.
- The resize path updated width/height without fitting the font to the new bounds.

## Root cause

- The inline textarea used fixed light-mode styling and dimensions instead of transparent, content-driven sizing.
- Resize applied raw geometry changes without a text metrics/font fitting pass, and fitted font sizes were not persisted on the text element.

## Fix

- Added `packages/whiteboard/src/text-layout.ts` with `DEFAULT_TEXT_FONT_SIZE = 18`, 2px padding, 1.3 line height, auto-size width/height computation, and `fitTextFontSize` (clamped between 2 and 400) using injected width measurement.
- Made the inline text editor transparent with no border/outline, and recompute its element size on each change through `applyTextAutoSize`.
- Applied `applyFittedTextFont` during text resize and stored the fitted `fontSize` on the element for persistence.
- Added 6 tests in `packages/whiteboard/src/text-layout.test.ts` covering auto-size single/multi-line sizing, empty placeholder sizing, and font fitting/clamping.

## Files changed

- `packages/whiteboard/src/text-layout.ts` (new)
- `packages/whiteboard/src/text-layout.test.ts` (new)
- `packages/whiteboard/src/index.tsx`
- `packages/whiteboard/src/engine.ts` (text bounds/export alignment where applicable)

## Verification

- [x] `pnpm test` — 85 tests passed across 14 files
- [x] `pnpm typecheck` — 16/16 tasks successful
- [x] `pnpm build` — 9/9 tasks successful (existing Vite large-chunk warning only)
- [x] Electron visual check: inline editor computed background `rgba(0, 0, 0, 0)`, border `0px`; box started at `96×28` and grew to `217×51` after typing two lines, then committed as a text layer
- [x] Automated tests cover shrink-to-fit font computation; manual drag-resize visual check not separately performed

## Regression risk

- Text geometry now depends on measured text width; `measureCanvasTextWidth` falls back to an estimated width if canvas measurement is unavailable.
- Existing saved text elements without `fontSize` keep using the default 18px font.

## Follow-up

Optional manual drag-resize visual check in Electron. Remaining static-review candidates are tracked in `MEMORY_MAP.md`.
