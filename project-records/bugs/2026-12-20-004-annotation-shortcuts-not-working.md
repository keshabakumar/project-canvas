# BUG-20261220-004 — Annotation shortcuts did not work across overlay and toolbar windows

- **Type:** Bug
- **Date:** 2026-12-20
- **Severity:** high
- **Status:** verified
- **Commit / Base:** Uncommitted on top of `a952809`

## Root cause

The Screen Annotation overlay runs as two separate Electron windows (`overlayWindow` for the transparent drawing canvas and `toolbarWindow` for the floating pill):
1. `apps/desktop/src/overlay-main.tsx` only handled `Escape` and `Ctrl+Z`/`Ctrl+Shift+Z` — clicking the canvas to draw moved keyboard focus to `overlayWindow`, causing `Shift+O` and all tool/color/stroke/zoom shortcuts to be ignored.
2. `apps/desktop/src/toolbar-main.tsx` only handled `Shift+O` and `Escape`, missing all tool/color/stroke/history/zoom shortcuts.
3. There was no IPC bridge to toggle toolbar popovers (`Objects Library`) or trigger image upload from `overlayWindow`.
4. Pressing `Escape` while a toolbar popover was open could drop straight to `click-through` instead of closing the popover first.

## Fix

- Created `apps/desktop/src/lib/annotation-shortcuts.ts` with `handleAnnotationKeyDown(...)` shared by both `overlay-main.tsx` and `toolbar-main.tsx`:
  - Tool keys: `V`, `M`, `C`, `H`, `B`/`P`, `K`, `E`, `I`, `L`, `A`, `W`, `R`, `U` (rounded rect), `O`, `N`, `T`, `S`.
  - Popovers/actions: `Shift+O` (Objects Library), `G` (Upload Image), `X` (swap stroke/fill), `D` (reset colors), `[`/`]` (stroke width), `Ctrl+Z` / `Ctrl+Shift+Z` / `Ctrl+Y` (undo/redo), `+`/`-`/`Ctrl+0` (zoom), `Esc` (close open popover first, then click-through).
  - Properly suppressed when typing inside `<input>` / `<textarea>` / contenteditable elements.
  - Pressing a tool shortcut on the toolbar while in `click-through` automatically switches back to `drawing` mode.
- Added `overlay:toggle-toolbar-popover` / `overlay:toggle-toolbar-popover-requested` and `overlay:trigger-upload-image` / `overlay:upload-image-requested` IPC channels across `packages/shared-types/src/index.ts`, `apps/desktop/electron/main/overlay-manager.ts`, `apps/desktop/electron/main/ipc.ts`, and `apps/desktop/electron/preload/index.ts`.
- Updated `OverlayManager.syncEscapeShortcut` so `Escape` closes an open toolbar popover before exiting to click-through.

## Affected files

- `apps/desktop/src/lib/annotation-shortcuts.ts` (new)
- `apps/desktop/src/overlay-main.tsx`
- `apps/desktop/src/toolbar-main.tsx`
- `apps/desktop/electron/main/overlay-manager.ts`
- `apps/desktop/electron/main/ipc.ts`
- `apps/desktop/electron/preload/index.ts`
- `packages/shared-types/src/index.ts`

## Verification

- `pnpm test`: 14/14 files, 88/88 tests passed.
- `pnpm typecheck`: 16/16 tasks passed.
- `pnpm build`: 9/9 tasks passed.
- Live Electron check (`verify-annotation-shortcuts.cjs`):
  - `OVERLAY_SHORTCUTS`: `{"r":"rect","o":"ellipse","w":"cable","e":"eraser","width":{"wBefore":3.5,"wAfterInc":4.5,"wAfterDec":3.5},"swapWorked":true,"shiftOOpenFromOverlay":true,"shiftOCloseFromOverlay":true}`
  - `TOOLBAR_SHORTCUTS`: `{"b":"pen","t":"text","s":"sticky","u":{"tool":"rect","radius":16},"shiftOOpen":true,"escClosedPopover":true,"stillDrawingAfterFirstEsc":true,"wakeFromClickThrough":true}`
  - `TYPING_GUARD`: `{"typedSafe":true,"toolAfterTypingE":"text","stayedText":true}`
- `pnpm package:win:exe`: exited 0 (3m38s). Rebuilt `Project Canvas Setup 0.1.0.exe` and `Project Canvas 0.1.0.exe` in `apps/desktop/release/` with the shortcut fix included.
