# Project Canvas — Codebase Mindmap

> **Purpose:** Fast-lookup map of the entire monorepo, windows, IPC contracts, key state flows, and known gotchas — so changes can jump straight to the exact file without rescanning the codebase.

## Visual Architecture Map

```mermaid
flowchart LR
  PC["Project Canvas Monorepo"]

  PC --> Apps["apps/"]
  PC --> Pkgs["packages/"]
  PC --> Docs["docs/"]

  Apps --> Desktop["desktop/ (Electron + React)"]
  Apps --> Server["server/ (LAN Yjs + WebSocket)"]

  Desktop --> Main["electron/main/"]
  Desktop --> Preload["electron/preload/index.ts"]
  Desktop --> Platform["electron/platform/overlay-adapter.ts"]
  Desktop --> Renderer["src/ (3 Vite entries)"]

  Main --> M1["index.ts (app lifecycle, windows)"]
  Main --> M2["overlay-manager.ts (overlay + toolbar z-order, auto-orient, multi-display)"]
  Main --> M3["ipc.ts (all Zod-validated IPC handlers)"]
  Main --> M4["metadata-db.ts (node:sqlite WAL, 10 tables)"]
  Main --> M5["autosave-manager.ts (crash recovery journal)"]

  Renderer --> R1["index.html -> main.tsx -> App.tsx (Main Workspace)"]
  Renderer --> R2["overlay.html -> overlay-main.tsx (Transparent Canvas)"]
  Renderer --> R3["toolbar.html -> toolbar-main.tsx (Compact Auto-Orienting Pill)"]

  R1 --> Header["DesktopRibbonHeader.tsx (36px Menu + Nav + Annotate toggle)"]
  R1 --> Store["useAppStore.ts (Zustand: route, theme, project, pages, overlayState)"]
  R1 --> Pages["pages/ (Home, Whiteboard, PDF, Presentation, Recordings, Projects, Templates, Settings)"]

  Pkgs --> P1["whiteboard/ (Custom canvas studio, 1-col toolbox, Objects PNG lib, ctx menu)"]
  Pkgs --> P2["drawing-core/ (Geometry, hit-test, HiDPI crop, hold-to-snap shape recognition)"]
  Pkgs --> P3["overlay/ (DPR-aware HTML5 annotation canvas + undo-after-clear)"]
  Pkgs --> P4["shared-types/ (Zod schemas, IPC_CHANNELS, DesktopAPI, dock math)"]
  Pkgs --> P5["project-storage/ (ZIP .pcanvas via fflate + JSON fallback)"]
  Pkgs --> P6["pdf-engine/ (pdfjs-dist + pdf-lib export)"]
  Pkgs --> P7["media-engine/ (MIME picking, formatters)"]
```

## Fast File Lookup Table

| Area / Feature | Primary File(s) | Key Exports / Responsibilities |
| --- | --- | --- |
| **Top Menu & Nav Bar (`36px`)** | `apps/desktop/src/components/DesktopRibbonHeader.tsx` | `File` / `View` / `Tools` dropdowns, 8 horizontal tabs, direct `Annotate` toggle (`aria-pressed`), theme toggle. |
| **App Shell & Routing** | `apps/desktop/src/App.tsx`, `apps/desktop/src/stores/useAppStore.ts` | `NavRoute`: `home \| whiteboard \| pdf \| presentation \| recordings \| projects \| assets \| settings`. |
| **Whiteboard Studio** | `packages/whiteboard/src/index.tsx` | Single-col `42px` Photoshop toolbox (20 tools, Zoom In/Out, Objects, Upload), board color + transparency, inline Text/Sticky editor, right-click canvas & tool menus, floating Properties/Layers popovers, selection pill, live tool sync. |
| **Whiteboard Engine** | `packages/whiteboard/src/engine.ts` (+ `engine.test.ts`) | Element models, bounds, 8-handle resize, `elementsInMarquee`, `elementsInEllipse`, `getSelectionBounds`, `BOARD_COLOR_PRESETS`, `isDarkHexColor`, SVG export (supports `"transparent"`). |
| **Whiteboard PNG Objects** | `packages/whiteboard/src/object-library.ts` | 12 built-in offline stamps + `localStorage` persistent uploaded PNG library (`project-canvas-object-library-v1`). |
| **Whiteboard ↔ Overlay Sync** | `apps/desktop/src/pages/WhiteboardPage.tsx` | Connects `WhiteboardCanvas` to `window.desktopAPI.overlay` (`getToolState`, `setToolState`, `onToolStateChanged`). |
| **Shape Auto-Correction** | `packages/drawing-core/src/shape-recognition.ts` | `recognizeShapeFromStroke` (circle, ellipse, triangle, rect, diamond, pentagon/hexagon, line) & `shapeToPoints`. |
| **Annotation Canvas** | `packages/overlay/src/index.tsx`, `apps/desktop/src/overlay-main.tsx` | DPR-aware HTML5 canvas, 600ms hold-to-snap when `autoShape` ON, sharp polygon rendering, undo-after-clear, frozen screen backdrop. |
| **Floating Quick Toolbar** | `apps/desktop/src/toolbar-main.tsx` | Compact pill (`498×44` single / `538×44` multi-display), auto horizontal↔vertical, single Color+Size popover, `Wand2` Auto-Correct toggle, multi-display switcher, `Cursor` click-through & `Exit`. |
| **Overlay Window Manager** | `apps/desktop/electron/main/overlay-manager.ts` | Manages `overlayWin` & owned `toolbarWin`, global `Esc` while drawing/frozen, `resolveToolbarDockState` on drag, popover inward window expansion, `setDisplay()`. |
| **Platform Z-Order Adapter** | `apps/desktop/electron/platform/overlay-adapter.ts` | Overlay at `pop-up-menu (0)`, toolbar strictly above at `screen-saver (2)`, `setIgnoreMouseEvents(enabled, { forward: true })`. |
| **IPC Contracts & Preload** | `packages/shared-types/src/index.ts`, `apps/desktop/electron/main/ipc.ts`, `apps/desktop/electron/preload/index.ts` | All Zod schemas, `IPC_CHANNELS`, `DesktopAPI`, `resolveToolbarDockState`, `transitionOverlayState`. |
| **Storage, DB & Recovery** | `packages/project-storage/src/index.ts`, `apps/desktop/electron/main/metadata-db.ts`, `autosave-manager.ts` | ZIP `.pcanvas` archives (`fflate`), SQLite (`node:sqlite` WAL), atomic temp-and-rename writes, recovery snapshots. |
| **PDF / Present / Record** | `apps/desktop/src/pages/{PdfWorkspacePage,PresentationPage,RecordingsPage}.tsx`, `packages/{pdf-engine,media-engine}/` | Offline PDF markup & export, full-screen presenter stage, disk-backed WebM recording stream + FFmpeg check. |
| **LAN Sync Host (Optional)** | `apps/server/src/index.ts` | Local-only Yjs + WebSocket server with timing-safe room token auth and `/health`. |
| **Styles / Tailwind v4** | `apps/desktop/src/styles/index.css` | CSS variables (`dark` / `light`) + `@source` directives pointing to `packages/whiteboard/src` and `packages/ui/src`. |

## IPC Channel Groups (`IPC_CHANNELS`)

- **Overlay:** `overlay:activate`, `deactivate`, `set-click-through`, `set-frozen`, `set-display`, `get-active-display-id`, `active-display-changed`, `get-toolbar-dock`, `toolbar-dock-changed`, `set-toolbar-popover`, `clear`, `action`, `action-requested`, `set-tool-state`, `get-tool-state`, `tool-state-changed`, `get-state`, `state-changed`, `clear-requested`
- **Screenshots:** `screenshot:capture-screen`, `save-screen`, `save-region`
- **Projects & Recovery:** `project:open`, `save`, `get-recent`, `pick-pdf`, `save-autosave`, `list-recoverable`, `restore-recovery`, `discard-recovery`
- **PDF:** `pdf:read-bytes`, `save-annotated`
- **Recordings:** `recording:list-sources`, `start`, `append-chunk`, `stop`, `list`, `delete`, `reveal`
- **System & Theme:** `system:get-displays`, `get-app-info`, `check-ffmpeg`, `theme:set`

## Critical Gotchas (Already Solved — Don't Regress!)

1. **Tailwind v4 `@source`:** `apps/desktop/src/styles/index.css` **must** keep `@source "../../../../packages/whiteboard/src"` — otherwise utilities used only inside `packages/whiteboard` (like `right-0`, `bottom-0`, `w-11`) won't be emitted.
2. **Outer-edge toolbar docking:** `resolveToolbarDockState` measures the bar's **outer edges** (`bounds.x`, `bounds.x + width`, `bounds.y`, `bounds.y + height`) against `workArea` — NOT the center (a wide `498px` horizontal bar hugging `x=0` has `cx=249`).
3. **Whiteboard ↔ Overlay sync echo:** `WhiteboardCanvas` uses diff-based incoming sync so non-overlay tools (`text`, `sticky`, `select`, `circle-select`, `line`, `diamond`) are **never** overwritten back to `"pen"`.
4. **Text/Sticky focus bug:** Do **not** call `setPointerCapture()` on `pointerdown` when `tool === "text" || tool === "sticky"`; keep the `120ms` synthetic-blur guard and `requestAnimationFrame` focus.
5. **Windows overlay z-order:** Toolbar must stay strictly above the overlay (`parent: overlayWin`, `screen-saver: 2` vs `pop-up-menu: 0`, re-raise on overlay `focus`), and `pointerEvents: "none"` on disabled `<canvas>`.
6. **Circular chunk imports:** `packages/drawing-core/src/shape-recognition.ts` keeps its own `distanceBetween` / `pointToSegmentDistance` helpers (only `import type { Point }`) to avoid Rollup circular chunk warnings.
7. **Windows paths with spaces:** `apps/desktop/scripts/dev.mjs` spawns `require("electron")` directly without `shell: true` and strips `ELECTRON_RUN_AS_NODE`.
8. **Restart Electron after main-process changes:** Edits in `electron/main/`, `preload/`, or `shared-types` require restarting `pnpm dev` to reload `dist-electron/`.

## Commands

```bash
pnpm test         # Vitest (9 files, 47 tests)
pnpm typecheck    # Turborepo typecheck (10 packages)
pnpm build        # Electron main/preload + Vite renderer (9 tasks)
pnpm dev          # Run desktop app locally
pnpm package:win  # Unpacked Windows dev package
```
