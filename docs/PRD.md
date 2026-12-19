# Product Requirements Document (PRD)

**Product:** Project Canvas  
**Version:** 0.1.0  
**Platforms:** Windows, macOS, Linux  
**Data Model:** Offline-first, local-only

## Core Capabilities

1. **Whiteboard Studio (Primary)** — Custom HTML5 Canvas infinite studio (no Excalidraw dependency) with single-column Photoshop-style toolbox, multi-page tabs, layers, undo/redo, board color & full transparency, Rectangle & Circle shapes with adjustable corner radius (`0–64px`), rotation with `Shift` `15°` snap, Box & Circle selection, PNG Objects library (12 built-in stamps + custom uploads), full right-click context menus, draw-and-hold Auto-Shape recognition, and alpha-aware PNG/SVG export.
2. **Screen Annotation Overlay (Primary)** — Transparent always-on-top overlay toggled via the top-bar `Annotate` button or `Ctrl+Shift+A` (no dedicated nav page). Includes explicit drawing, click-through, and freeze-screen modes across multiple monitors, a categorized `298×35px` floating pill with auto horizontal↔vertical edge docking, live two-way sync with the Whiteboard, and a direct button to open the Whiteboard.
3. **Screenshot & Freeze Screen** — Full-screen and HiDPI-clamped region PNG capture without losing active annotations.
4. **PDF Workspace** — Drag-and-drop offline PDF rendering via `pdfjs-dist` with zoom, page navigation, Pen/Highlighter/Eraser annotation layer, and non-destructive annotated export via `pdf-lib`.
5. **Presentation Mode** — Full-screen presentation stage rendering live DPR-scaled Whiteboard elements, frame strip, keyboard navigation, laser pointer, and spotlight lens.
6. **Screen & Audio Recording** — Capture screen + microphone via `desktopCapturer` / `MediaRecorder` with disk-backed chunk streaming, SQLite recordings library, and system FFmpeg detection.
7. **Optional LAN Collaboration Host (`apps/server`)** — Standalone Yjs + WebSocket server for peers on the same LAN with timing-safe room-token authentication and disk persistence.

## Main Navigation (8 Routes)

1. Home
2. Whiteboard
3. PDF (`PDF Workspace`)
4. Present (`Presentation Mode`)
5. Record (`Recordings`)
6. Projects
7. Templates (`Assets & Templates`)
8. Settings

Screen Annotation is launched directly from the top-bar **`Annotate`** toggle button or `Ctrl+Shift+A`.

## Explicit Non-Goals (Local-Only Edition)

- No user login or account system.
- No cloud sync or cloud storage.
- No public-internet multiplayer relay/signaling infrastructure.

## Design Tokens Baseline

- Theme: dark charcoal default, optional light theme
- Primary accent: blue
- Layout: single `36px` top menu/nav bar, slim `42px` single-column Whiteboard toolbox, on-demand floating `Properties` & `Layers` popovers
- Icons: Lucide React
- Border radius: 8–12 px
- Motion: minimal and purposeful

## Open Decisions

- **PC-010:** Commercial licensing model and open-source license selection remain undecided.
