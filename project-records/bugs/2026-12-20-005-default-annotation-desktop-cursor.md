# BUG-20261220-005 — Desktop cursor selected but Windows not clickable

- **Type:** Bug
- **Status:** fixed; verified packaged startup
- **Severity:** high
- **Date reported:** 2026-12-20
- **Last updated:** 2026-12-20
- **Affected version/commit:** Working tree after `32d5bcf`
- **Environment:** Windows Electron desktop annotation overlay
- **Related records:** `UPD-20261220-010`, `UPD-20261220-011`

## Summary

Annotation could appear selected in Cursor mode while the full overlay still received mouse input, preventing Windows desktop controls such as the Start button from receiving clicks.

## Steps to reproduce

1. Start screen annotation.
2. Select Cursor & Select.
3. Try to click the Windows Start button or another desktop control.

## Expected behavior

Desktop cursor/passthrough is enabled by default, and desktop controls remain clickable until a drawing or selection tool is explicitly chosen.

## Actual behavior

The toolbar could show cursor/highlight state while the overlay remained in drawing mode.

## Root cause

Activation paths entered drawing mode, and the combined Cursor button only opened the popover instead of setting the overlay to `click-through`. Keyboard tool selection could also change the tool without leaving passthrough.

## Fix

- Annotation activation now uses `activateClickThrough()` by default.
- The Cursor & Select button now calls `setClickThrough(true)`.
- Selecting Move/Box/Circle/Hand exits passthrough and enables drawing/selection.
- Keyboard-selected tools exit passthrough before drawing.
- Removed the separate cursor ON/OFF control.

## Files changed

- `apps/desktop/electron/main/index.ts`
- `apps/desktop/electron/main/ipc.ts`
- `apps/desktop/src/toolbar-main.tsx`
- `apps/desktop/src/overlay-main.tsx`
- `apps/desktop/src/pages/ScreenAnnotationPage.tsx`

## Verification

- [x] `pnpm test`: 89/89 passed
- [x] `pnpm typecheck`: 16/16 passed
- [x] `pnpm build`: 9/9 passed
- [x] Packaged Windows EXE startup check

## Regression risk

Low for drawing workflows: selecting a real tool remains responsible for disabling passthrough. Cursor/empty desktop use now starts correctly in passthrough mode. Packaged startup was verified; direct Windows Start-button clicking should be confirmed once in the running EXE.
