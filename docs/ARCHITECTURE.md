# Architecture

## Monorepo Boundaries

Project Canvas uses a pnpm + Turborepo TypeScript monorepo. `apps/desktop` coordinates packages; engine logic lives in `packages/*`:

| Package | Responsibility |
| --- | --- |
| `ui` | Reusable UI components and theme tokens |
| `drawing-core` | Drawing types, geometry, hit-testing, HiDPI crop, and hold-to-snap Auto-Shape recognition (`shape-recognition.ts`) |
| `whiteboard` | Custom HTML5 Canvas drafting studio, `42px` single-column toolbox, rotation/corner-radius engine, PNG Objects library, SVG export |
| `overlay` | Transparent overlay controller, DPR-aware HTML5 canvas, hold-to-snap rendering, undo-after-clear |
| `pdf-engine` | `pdfjs-dist` rendering + normalized annotation layer + `pdf-lib` export |
| `media-engine` | Recording MIME selection and duration/size formatters |
| `project-storage` | Portable ZIP `.pcanvas` archive read/write (`fflate`) + legacy JSON fallback |
| `shared-types` | Cross-process types, Zod schemas, IPC contracts, overlay state machine, and outer-edge toolbar dock math |

`apps/server` hosts the optional standalone local LAN collaboration server (Yjs + WebSocket).

## Electron Process Model

- **Main process (`apps/desktop/electron/main/`):** Windows, OS integration, menus, global shortcuts, capture, filesystem access, built-in `node:sqlite` metadata DB, crash-safe autosave journal, and FFmpeg detection.
- **Preload (`apps/desktop/electron/preload/`):** Minimal typed bridge exposed via `contextBridge` (`sandbox: true`).
- **Platform adapters (`apps/desktop/electron/platform/`):** `WindowsOverlayAdapter`, `MacOSOverlayAdapter`, `LinuxOverlayAdapter` managing z-order and `setIgnoreMouseEvents(enabled, { forward: true })`.
- **Renderer (`apps/desktop/src/`):** Three Vite entries — main workspace (`index.html`), transparent overlay (`overlay.html`), and categorized floating pill toolbar (`toolbar.html`) using React 19 + Tailwind CSS 4 + Zustand 5.

## Windows

| Window | Purpose |
| --- | --- |
| Main (`index.html`) | Full application workspace (Home, Whiteboard, PDF, Present, Record, Projects, Templates, Settings) |
| Overlay (`overlay.html`) | Transparent always-on-top screen annotation canvas (`pop-up-menu` z-order) |
| Quick toolbar (`toolbar.html`) | Auto-orienting categorized floating pill (`298×35px`, `screen-saver` z-order strictly above overlay) |

## Overlay State Machine

Overlay behavior is modeled as an explicit state machine (never independent booleans):

1. `inactive` — No active overlay session.
2. `drawing` — Overlay captures pointer input for annotations.
3. `click-through` — Pointer events pass through to underlying windows (`Cursor` mode).
4. `frozen` — Captured frame displayed beneath annotations as a static background.

## Coordinate-Space Rule

Whiteboard, PDF page, and screen-overlay coordinate systems remain separate. Each engine owns its own coordinate transforms, DPR scaling, and lifecycle.
