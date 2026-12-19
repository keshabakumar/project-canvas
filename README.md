# Project Canvas

Local-first, cross-platform desktop visual productivity application combining an infinite whiteboard, transparent screen annotation, PDF markup, network topology design, presentation mode, screen recording, and an optional local LAN collaboration host.

> **Status:** All application modules (Milestones 0–9) are implemented and unit-tested. See [Release Checklist (`docs/RELEASE-CHECKLIST.md`)](./docs/RELEASE-CHECKLIST.md) for remaining external release tasks (code signing, app icons, OS-specific Wayland/macOS QA, and `PC-010` license selection).

## Key Features Implemented

- **Whiteboard:** Custom Project Canvas infinite drafting studio (Select, Pan, Pen, Marker, Line, Arrow, Rectangle, Ellipse, Sticky note, Text, Eraser, dot/line/plain grids, right-side Properties Inspector, z-ordering, PNG/SVG export) with multi-page tabs and portable ZIP `.pcanvas` archives (`fflate`).
- **Crash-safe local storage:** Built-in SQLite metadata index (`node:sqlite`, WAL mode, zero native rebuilds) + atomic temp-and-rename saves + debounced background autosave recovery snapshots.
- **Screen annotation overlay:** Explicit 4-state machine (`inactive`, `drawing`, `click-through`, `frozen`), separate draggable always-on-top Quick Toolbar window so click-through never locks controls, undo-after-clear restoration, and global shortcuts (`Ctrl+Shift+A`, `Ctrl+Shift+X`, `Ctrl+Shift+F`).
- **Screenshot & freeze screen:** Full-screen & HiDPI-clamped region PNG capture and freeze-screen mode preserving drawn annotations.
- **PDF workspace:** Offline `pdfjs-dist` rendering, zoom & page navigation, normalized annotation overlay layer, and non-destructive annotated PDF export via `pdf-lib`.
- **Network designer:** Device library, IP/VLAN/hostname inspector, draggable canvas, smart links, starter templates (`Office LAN`, `DMZ & App Tier`), and SVG/JSON export.
- **Presentation mode:** Full-screen stage, frame strip, keyboard navigation, laser pointer, and spotlight lens.
- **Screen & audio recording:** `desktopCapturer` + `MediaRecorder` with disk-backed chunk streaming, SQLite recordings library, and system FFmpeg detection.
- **LAN collaboration host (`apps/server`):** Standalone Yjs + WebSocket server with timing-safe room-token authentication and disk persistence (no cloud infrastructure).

## Repository Layout

```text
project-canvas/
├── apps/
│   ├── desktop/              # Electron main/preload/platform + React renderer (index, overlay, toolbar)
│   └── server/               # Local LAN collaboration host (Yjs + WebSocket)
├── packages/
│   ├── drawing-core/         # Geometry, stroke models, hit-testing, HiDPI crop clamping
│   ├── media-engine/         # Recording MIME selection and duration/size formatters
│   ├── network-toolkit/      # Device catalog, topology templates, graph helpers, SVG export
│   ├── overlay/              # DPR-aware HTML5 annotation canvas with undo-after-clear
│   ├── pdf-engine/           # Normalized PDF annotations + pdf-lib export pipeline
│   ├── project-storage/      # ZIP .pcanvas archive read/write + legacy JSON fallback
│   ├── shared-types/         # Zod schemas, IPC channels, DesktopAPI, overlay state machine
│   └── whiteboard/           # Excalidraw integration wrapper
├── docs/                     # PRD, Architecture, Database, IPC, Testing, Release Checklist
└── scripts/                  # Build, release, and validation scripts
```

## Quick Start

Prerequisites: Node.js `>=22.0.0`, pnpm `>=9.0.0`.

```bash
pnpm install
pnpm test         # Run unit & integration tests across packages and server
pnpm typecheck    # Typecheck all workspaces via Turborepo
pnpm build        # Build Electron main, sandboxed preload, and Vite renderer
pnpm dev          # Launch the desktop app locally
pnpm package:win  # Build unpacked Windows development package
```

To run the optional LAN collaboration host:

```bash
pnpm --filter @project-canvas/server start
```

## Documentation

- [Technical Implementation Blueprint](./Project_Canvas_Technical_Implementation_Blueprint.md)
- [Product Requirements (`docs/PRD.md`)](./docs/PRD.md)
- [Architecture (`docs/ARCHITECTURE.md`)](./docs/ARCHITECTURE.md)
- [Data Model & Storage (`docs/DATABASE.md`)](./docs/DATABASE.md)
- [IPC Contracts (`docs/IPC-CONTRACTS.md`)](./docs/IPC-CONTRACTS.md)
- [Testing & QA (`docs/TESTING.md`)](./docs/TESTING.md)
- [Release Checklist (`docs/RELEASE-CHECKLIST.md`)](./docs/RELEASE-CHECKLIST.md)
- [Security Policy (`SECURITY.md`)](./SECURITY.md)

## License

Undecided (`PC-010`). Until a license file is added, all rights are reserved by the author.
