# Project Canvas

Local-first, cross-platform desktop visual productivity application combining an infinite drafting whiteboard, transparent screen annotation, PDF markup, presentation mode, screen recording, and an optional local LAN collaboration host.

> **Status:** All active modules are implemented and unit-tested (`47` tests across `9` test files). See [Project Mindmap (`docs/PROJECT-MINDMAP.md`)](./docs/PROJECT-MINDMAP.md) for a fast architecture & file lookup guide, and [Release Checklist (`docs/RELEASE-CHECKLIST.md`)](./docs/RELEASE-CHECKLIST.md) for remaining external release tasks (code signing, app icons, Wayland/macOS QA, and `PC-010` license selection).

## Key Features

- **Compact desktop shell (`36px` top bar):** Classic `File` / `View` / `Tools` menus, horizontal navigation tabs, direct **`Annotate`** on/off toggle button (no separate annotation page), and dark/light theme toggle.
- **Custom Whiteboard Studio (no Excalidraw):**
  - **Single-column modern Photoshop toolbox (`42px` wide, zero scrollbar at `1280×720`):** 20 compact icon tools — Move, Box Select, **Circle Select**, Pan, Brush, Marker, Eraser, Eyedropper, Line, Arrow, Rect, Rounded Rect, Ellipse, Diamond, Text, Sticky Note, **Zoom In / Zoom Out**, **Objects PNG library**, Upload PNG, and FG/BG color wells with swap.
  - **Board color & full transparency:** Curated board presets (`Graphite`, `Slate`, `Chalkboard`, `Blueprint`, `White`, `Cream`, `Cool Gray`, **`Transparent`** with checkerboard preview), custom board color picker, **`transparent`** swatch option for Stroke & Fill, and `0%–100%` opacity sliders (real alpha-transparent PNG/SVG export).
  - **Multiple & circle selection:** Drag-box (`V` / `M`), elliptical **Circle Select (`C`)**, `Shift+click`, `Ctrl+A`, floating selection action pill (`Copy`, `Cut`, `Move`, `Delete`), and arrow-key nudging.
  - **Full right-click menus:** Right-click any object or selection for `Move`/nudge arrows, `Copy`, `Cut`, `Paste here`, `Duplicate`, `Bring to front`, `Send to back`, `Lock`, `Hide`, `Tool options…`, and `Delete`. Right-click any toolbox icon for stroke/opacity/color/eraser options.
  - **PNG Objects library:** Top **`Object`** upload button saves PNG/JPG/WebP/SVG files persistently (`localStorage`) alongside 12 built-in offline stamps (`Check`, `Warning`, `Star`, `Info`, `Laptop`, `Server`, `Database`, `Cloud`, `Idea`, `Flag`, `Target`, `Lock`).
  - **On-demand floating panels:** `Properties` and `Layers` popovers stay closed by default to maximize canvas space.
- **Draw-and-hold shape auto-correction (`Auto`):** Toggle ON in Whiteboard or the floating Annotation toolbar; hold the pen steady for `~0.6s` at the end of a freehand stroke to snap uneven **circles, ellipses, triangles, rectangles, diamonds, pentagons/hexagons, and lines** into crisp geometry.
- **Screen annotation overlay:**
  - Compact floating toolbar (`498×44` single display / `538×44` multi-display) with **auto horizontal ↔ vertical orientation** when dragged near top/bottom or left/right screen edges.
  - **Multi-display support:** Drag freely across monitors and switch the active drawing display with the built-in display selector button.
  - **Single Color + Brush Size popover** (`6` presets, custom color picker, `4` stroke sizes), live **two-way tool/color/stroke/auto-correct sync** with Whiteboard, `Cursor` click-through mode, temporary global `Esc` exit, freeze screen (`Ctrl+Shift+F`), undo-after-clear, and HiDPI screenshot capture.
- **Crash-safe local storage:** Built-in SQLite metadata index (`node:sqlite`, WAL mode, zero native rebuilds), portable ZIP `.pcanvas` archives (`fflate`) with atomic saves, multi-page tabs, and debounced autosave recovery snapshots.
- **PDF workspace:** Offline `pdfjs-dist` rendering, zoom & page navigation, normalized annotation overlay, and non-destructive annotated PDF export via `pdf-lib`.
- **Presentation mode:** Full-screen stage, frame strip, keyboard navigation, laser pointer, and spotlight lens.
- **Screen & audio recording:** `desktopCapturer` + `MediaRecorder` with disk-backed chunk streaming, SQLite recordings library, and system FFmpeg detection.
- **LAN collaboration host (`apps/server`):** Optional standalone Yjs + WebSocket server with timing-safe room-token authentication and disk persistence (zero cloud dependencies).

## Repository Layout

```text
project-canvas/
├── apps/
│   ├── desktop/              # Electron main/preload/platform + React renderer (index, overlay, toolbar)
│   └── server/               # Optional local LAN collaboration host (Yjs + WebSocket)
├── packages/
│   ├── drawing-core/         # Geometry, stroke models, hit-testing, HiDPI crop, shape auto-correction
│   ├── media-engine/         # Recording MIME selection and duration/size formatters
│   ├── overlay/              # DPR-aware HTML5 annotation canvas + hold-to-snap + undo-after-clear
│   ├── pdf-engine/           # Normalized PDF annotations + pdf-lib export pipeline
│   ├── project-storage/      # ZIP .pcanvas archive read/write + legacy JSON fallback
│   ├── shared-types/         # Zod schemas, IPC channels, DesktopAPI, overlay state & dock math
│   └── whiteboard/           # Custom infinite drafting studio, PNG objects library, SVG export
├── docs/                     # Project Mindmap, PRD, Architecture, Database, IPC, Testing, Release
└── scripts/                  # Build, release, and validation scripts
```

## Keyboard Shortcuts

- **Global / Overlay:** `Ctrl+Shift+A` toggle annotation overlay · `Ctrl+Shift+X` click-through · `Ctrl+Shift+F` freeze screen · `Esc` exit overlay
- **Whiteboard:** `V` Move · `M` Box Select · `C` Circle Select · `H` Pan · `B` Brush · `K` Marker · `E` Eraser · `I` Eyedropper · `L` Line · `A` Arrow · `R` Rect · `U` Round Rect · `O` Ellipse · `N` Diamond · `T` Text · `S` Sticky Note · `G` Upload Object · `[` / `]` brush/eraser size · `Ctrl+C/X/V/D/A` · `Arrow` nudge (`Shift+Arrow` 16px) · `Del` delete selected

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

- **[Project Mindmap (`docs/PROJECT-MINDMAP.md`)](./docs/PROJECT-MINDMAP.md)** — quick visual & file-path reference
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
