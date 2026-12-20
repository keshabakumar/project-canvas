# UPD-20261220-006 — Exact minimap preview, background annotation lifecycle, and full annotation toolbar

- **Type:** Update
- **Date:** 2026-12-20
- **Status:** verified
- **Severity:** info
- **Commit / Base:** Uncommitted on top of `a952809` (alongside `BUG-20261220-003` and `UPD-20261220-005`)

## Summary

1. **Exact minimap page preview & minimize toggle** (`packages/whiteboard/src/minimap.tsx`, `packages/whiteboard/src/index.tsx`):
   - Extracted shared `drawBoardBackground(...)` so both the main canvas and minimap render the exact board color, transparency checkerboard, dots, grid lines, ruled notebook paper, and engineering ruler grid.
   - Added `renderScene` and `renderVersion` (`imageLoadVersion`) props on `WhiteboardMinimap` so it draws real cables, elements (shapes, brush styles, text fonts, bold/italic, sticky notes, rotation/flip, border radius, loaded images, device labels), and cable interface badges instead of simplified boxes.
   - Added a persisted Minimize/Expand toggle (`project-canvas.minimap-minimized` in `localStorage`) that collapses the minimap to a compact pill (`Page N map  100%  ^`).
2. **Background annotation lifecycle on app close** (`apps/desktop/electron/main/index.ts`, `apps/desktop/electron/main/overlay-manager.ts`, `apps/desktop/electron/main/ipc.ts`, `apps/desktop/src/overlay-main.tsx`):
   - Closing `mainWindow` (when not quitting) keeps the floating annotation toolbar alive; if the overlay was inactive, it opens automatically in desktop `click-through` mode (`overlayManager.activateClickThrough()`).
   - `window-all-closed` stays alive while `overlayManager.hasOpenToolbar()` is true.
   - Clicking `Close annotation` (`X`) on the floating toolbar calls `app.quit()` when `mainWindow` is already closed, shutting down the app completely; pressing `Escape` while drawing exits to `click-through` instead of quitting unexpectedly.
   - Clicking **Dashboard** or **Whiteboard** on the floating toolbar restores or recreates `mainWindow` (`ensureMainWindow("home" | "whiteboard")`) and navigates directly.
   - `second-instance` calls `ensureMainWindow()` to restore the main window if only the annotation tab is open.
3. **Full Whiteboard toolbox parity on Annotation overlay & floating toolbar** (`packages/shared-types/src/index.ts`, `packages/drawing-core/src/index.ts`, `packages/overlay/src/index.tsx`, `apps/desktop/src/toolbar-main.tsx`, `apps/desktop/electron/preload/index.ts`, `apps/desktop/src/App.tsx`):
   - Expanded `OverlayToolSchema`, `AnnotationTool`, `SyncedAnnotationTool`, and `OverlayCanvas` to support: Move/Select, Box Select, Circle Select, Hand Pan, Brush/Pen (6 styles + Auto-Shape), Marker/Highlighter, Eraser (snapshot undo), Eyedropper, Line, Arrow, Network Cable (8 styles including dual-wave wireless), Rectangle (corner radius), Circle/Ellipse, Text, Sticky Note, Zoom In/Out/Reset, Delete Selected, Starter Objects placement, Upload Image, and Stroke/Fill/Swap/Transparent colors.
   - Re-organized the floating toolbar pill (`584px` single / `614px` multi-display) with categorized popovers (`select`, `draw`, `shapes`, `cable`, `objects`, `color`, `actions`, `displays`), direct **Dashboard** (`Home`), **Whiteboard**, and **Close/Exit** buttons, and `ResizeObserver` popover measurement so popovers never clip.
   - Re-exported `BRUSH_STYLES`, `BUILT_IN_OBJECTS`, and `CABLE_DEFS` from `packages/whiteboard/src/index.tsx`.

## Affected files

- `packages/whiteboard/src/minimap.tsx`
- `packages/whiteboard/src/index.tsx`
- `packages/shared-types/src/index.ts`
- `packages/drawing-core/src/index.ts`
- `packages/overlay/src/index.tsx`
- `apps/desktop/electron/main/index.ts`
- `apps/desktop/electron/main/overlay-manager.ts`
- `apps/desktop/electron/main/ipc.ts`
- `apps/desktop/electron/preload/index.ts`
- `apps/desktop/src/App.tsx`
- `apps/desktop/src/overlay-main.tsx`
- `apps/desktop/src/toolbar-main.tsx`

## Verification

- `pnpm test`: 14/14 files, 88/88 tests passed.
- `pnpm typecheck`: 16/16 tasks passed.
- `pnpm build`: 9/9 tasks passed (`overlay` 18.07 kB, `toolbar` 28.76 kB).
- Electron verification script (`verify-round3.cjs`):
  - `MINIMAP_EXPANDED`: `found: true, distinctBuckets: 23, width: 270, height: 162` (exact Ruled paper lines + stroke rendered in screenshot `r3-minimap-expanded.png`).
  - `MINIMAP_MINIMIZED`: `canvasPresent: false, expandBtnPresent: true` (`r3-minimap-minimized.png`).
  - `AFTER_MAIN_CLOSE`: `mainWindowStillAlive: false, toolbarVisible: true, overlayVisible: true, quitTriggered: false, state: "click-through", winW: 584, winH: 44, pillW: 531, pillH: 35, pillClipped: false, scrollOverflowX: false` (all Dashboard/Whiteboard/Cable/Objects/Zoom/Upload buttons present).
  - `POPOVER_DRAW` & `POPOVER_COLOR`: `clippedTop: false, clippedRight: false`, all 6 brush styles + Stroke/Fill/Swap tabs verified (`r3-toolbar-draw.png`, `r3-toolbar-color.png`).
  - `DASHBOARD_RESTORED`: `recreated: true, visible: true, dashHeading: true`.
  - `RECLOSED_MAIN` → click `Close annotation`: `LIFECYCLE: before-quit fired`.

## Follow-up

- Restart `pnpm dev` so the running Electron process picks up the updated main-process lifecycle and preload IPC handlers.
- Optional visual smoke checks for vertical dock orientation with the new `584px` toolbar and placing an Object/uploaded image directly over a desktop window.
