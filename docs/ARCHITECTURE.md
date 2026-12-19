# Architecture

## Monorepo Boundaries

Project Canvas uses a pnpm + Turborepo TypeScript monorepo. `apps/desktop` coordinates packages; engine logic lives in `packages/*`:

| Package | Responsibility |
| --- | --- |
| `ui` | Reusable UI components and theme tokens |
| `drawing-core` | Drawing types, geometry, and shared tool primitives |
| `whiteboard` | `@excalidraw/excalidraw` integration |
| `overlay` | Transparent overlay controller, state machine, input handling |
| `pdf-engine` | `pdfjs-dist` rendering + separate annotation layer |
| `network-toolkit` | Device library, interfaces, connectors, topology templates |
| `media-engine` | Screenshots, freeze frame, recording, FFmpeg post-processing |
| `project-storage` | `.pcanvas` archive read/write, SQLite metadata, autosave journal |
| `shared-types` | Cross-process types, Zod schemas, IPC contracts |

`apps/server` is reserved for the optional local LAN collaboration host (Yjs + WebSocket).

## Electron Process Model

- **Main process (`apps/desktop/electron/main/`):** Windows, OS integration, menus, global shortcuts, capture, filesystem access, SQLite, FFmpeg spawning.
- **Preload (`apps/desktop/electron/preload/`):** Minimal typed bridge exposed via `contextBridge`.
- **Platform adapters (`apps/desktop/electron/platform/`):** `WindowsOverlayAdapter`, `MacOSOverlayAdapter`, `LinuxOverlayAdapter`.
- **Renderer (`apps/desktop/src/`):** React + Vite UI, Zustand stores, canvas engines.

## Windows

| Window | Purpose |
| --- | --- |
| Main | Full application workspace |
| Overlay | Transparent screen annotation (independent lifecycle) |
| Quick toolbar | Floating annotation controls |
| Presentation | Full-screen presentation view |

## Overlay State Machine

Overlay behavior is modeled as an explicit state machine (never independent booleans):

1. `inactive` — No active overlay session.
2. `drawing` — Overlay captures pointer input for annotations.
3. `click-through` — Pointer events pass through to underlying windows.
4. `frozen` — Captured frame displayed beneath annotations as a static background.

## Coordinate-Space Rule

Whiteboard, PDF page, and screen-overlay coordinate systems must remain separate. Each engine owns its own coordinate transforms, DPR scaling, and lifecycle.
