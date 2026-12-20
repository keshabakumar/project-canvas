<div align="center">

# Project Canvas

**Local-first desktop whiteboard, transparent screen annotation, PDF markup, presentation stage, and screen recorder — built with zero cloud dependencies.**

<p>
  <a href="https://github.com/keshabakumar/project-canvas/actions/workflows/ci.yml">
    <img src="https://img.shields.io/badge/CI-passing-22c55e?style=flat-square" alt="CI Status" />
  </a>
  <img src="https://img.shields.io/badge/tests-88%20passed-3b82f6?style=flat-square" alt="88 tests passed" />
  <img src="https://img.shields.io/badge/version-0.1.0-6366f1?style=flat-square" alt="Version 0.1.0" />
  <a href="./LICENSE">
    <img src="https://img.shields.io/badge/license-MIT-f59e0b?style=flat-square" alt="MIT License" />
  </a>
  <img src="https://img.shields.io/badge/platform-Windows%20%7C%20macOS%20%7C%20Linux-475569?style=flat-square" alt="Platforms" />
  <img src="https://img.shields.io/badge/storage-100%25%20local%20%26%20offline-0f766e?style=flat-square" alt="100% local and offline" />
</p>

<p>
  <a href="#-interface-showcase">Interface</a> ·
  <a href="#-features">Features</a> ·
  <a href="#-technology-stack">Tech Stack</a> ·
  <a href="#-keyboard-shortcuts">Shortcuts</a> ·
  <a href="#-quick-start">Quick Start</a> ·
  <a href="#-architecture">Architecture</a> ·
  <a href="#-documentation">Docs</a>
</p>

<br />

<img src="./docs/assets/whiteboard-studio.png" alt="Project Canvas — Custom Whiteboard Studio in Dark Mode" width="100%" />

<p><sub><b>Whiteboard Studio</b> — compact 36px top bar, single-column 42px Photoshop-style toolbox, rounded rectangles, rotation &amp; resize handles, sticky notes, floating selection actions, and one-click Annotate toggle.</sub></p>

</div>

---

## Why Project Canvas?

| | Principle | What It Means |
| :-: | --- | --- |
| 🔒 | **100% Local & Offline** | No login, no accounts, no cloud sync, no telemetry. Every `.pcanvas` project, PDF, recording, and asset stays on your machine. |
| 🎨 | **Maximum Canvas Space** | A single `36px` top menu/navigation bar, a slim `42px` single-column toolbox, and on-demand `Properties` & `Layers` popovers that stay closed until you need them. |
| ✏️ | **Draw Over Any App** | Activate the transparent always-on-top overlay from anywhere (`Ctrl+Shift+A`), draw on live windows or freeze the screen, switch monitors, or jump right back into the Whiteboard. |
| 🛡️ | **Crash-Safe by Design** | Portable ZIP `.pcanvas` archives with atomic temp-and-rename writes, SQLite WAL metadata index, and automatic recovery snapshots. |

---

## 🖼️ Interface Showcase

<table>
  <tr>
    <td width="58%" valign="top">
      <img src="./docs/assets/home-dashboard.png" alt="Project Canvas Home Workspace" width="100%" />
      <p align="center"><sub><b>Home Workspace</b> — quick actions for Whiteboard, local <code>.pcanvas</code> projects, PDF markup, and screen annotation alongside recent files and recovery banners.</sub></p>
    </td>
    <td width="42%" valign="top">
      <p align="center">
        <img src="./docs/assets/annotation-toolbar.png" alt="Categorized Floating Annotation Toolbar" width="95%" />
      </p>
      <p align="center"><sub><b>Floating Annotation Pill (298×35px)</b><br /><code>Grip · Cursor · Draw ▾ · Shapes ▾ · Eraser · Color ▾ · Undo · More ▾ · Display · Whiteboard · Exit</code></sub></p>
      <br />
      <table width="100%">
        <tr>
          <td width="50%" align="center">
            <img src="./docs/assets/annotation-draw-popover.png" alt="Annotation Draw Popover" width="100%" />
            <br /><sub><b>Draw Popover</b> + Auto-Shape</sub>
          </td>
          <td width="50%" align="center">
            <img src="./docs/assets/annotation-shapes-popover.png" alt="Annotation Shapes Popover" width="100%" />
            <br /><sub><b>Shapes</b> + Corner Radius</sub>
          </td>
        </tr>
      </table>
    </td>
  </tr>
</table>

> **Smart Edge Docking:** Drag the floating annotation bar near the **left or right** edge of any monitor and it automatically flips into a **vertical bar**; drag it near the **top or bottom** edge and it returns to a **horizontal pill**. On multi-monitor setups, drag it across displays or click the built-in display selector.

---

## ✨ Features

### Custom Whiteboard Studio
Built from scratch on HTML5 Canvas — **no Excalidraw template**.
- **Single-column Photoshop-style toolbox (`42px` wide):** Compact icons with zero scrollbar at `1280×720` — Move, Box Select, Circle Select, Hand Pan, Brush/Pen, Marker/Highlighter, Eraser, Eyedropper, Line, Arrow, Rectangle, Circle/Ellipse, Type Tool, Sticky Note, Zoom In/Out, PNG Objects Library, Upload PNG, and overlapping FG/BG color wells with swap.
- **Focused shapes with adjustable corner radius:** Keeps **Rectangle** and **Circle / Ellipse** front and center (legacy `round-rect` and `diamond` elements still render cleanly when opening older files). Rectangles support adjustable **corner radius (`0–64px`)** with instant presets (`0 / 8 / 16 / 32px`).
- **Rotation & transform:** Drag the canvas rotation handle on any shape, sticky note, text, or image (`Shift` snaps to `15°` increments) with a live angle indicator, or fine-tune with the Properties slider and `-90° / 0° / +90°` buttons.
- **Board color & full transparency:** Curated presets (`Graphite`, `Slate`, `Chalkboard`, `Blueprint`, `White`, `Cream`, `Cool Gray`, and checkerboard **`Transparent`**), custom board picker, a dedicated **`Transparent`** toggle button in Stroke & Fill color pickers, and `0–100%` opacity sliders. Exports preserve real alpha transparency in PNG and SVG.
- **Multiple & circle selection:** Drag-box (`M`), elliptical **Circle Select (`C`)**, `Shift+Click`, `Ctrl+A`, arrow-key nudging, and a floating bottom **Selection Actions** pill (`Copy`, `Cut`, `Move`, `Delete`).
- **Right-click everywhere:** Right-click any object or selection for Move/nudge arrows, Copy, Cut, Paste here, Duplicate, Bring to front, Send to back, Lock, Hide, Tool options, and Delete. Right-click any toolbox icon for Photoshop-style stroke, opacity, color, corner radius, and eraser options.
- **PNG Objects Library:** Click **`Object`** in the top bar to upload PNG/JPG/WebP/SVG assets saved locally alongside **12 built-in offline stamps** (`Check`, `Warning`, `Star`, `Info`, `Laptop`, `Server`, `Database`, `Cloud`, `Idea`, `Flag`, `Target`, `Lock`).
- **Multi-page & inline text:** Bottom page tabs (add, rename, delete) and instant inline editing for Text and Sticky Notes.

### Screen Annotation Overlay
- **One-click toggle:** Press **`Annotate`** in the top bar or `Ctrl+Shift+A` anywhere in the OS — no separate annotation tab needed.
- **Categorized floating toolbar (`298×35px`):** Grouped popovers keep the screen clear:
  - **Draw:** Pen, Highlighter, Line, Arrow, Text, Sticky Note, and **Auto-Shape ON/OFF**.
  - **Shapes:** Rectangle, Circle, and **Corner radius** presets (`0 / 8 / 16 / 28px`).
  - **Color:** Transparent swatch, 6 quick colors, custom color picker, and 4 stroke widths.
  - **More:** Redo, Freeze / Unfreeze screen, HiDPI screenshot capture, and Clear all.
  - **Direct Whiteboard button:** One click closes the overlay, restores the main window, and opens the Whiteboard.
- **Draw-and-Hold Auto-Shape:** With **Auto-Shape** ON (synced between Whiteboard and Annotation), pause your pen for `~0.6s` at the end of a stroke to snap uneven **circles, ellipses, triangles, rectangles, diamonds, pentagons/hexagons, and lines** into crisp geometry.
- **Click-through, Freeze & Multi-Display:** Explicit 4-state overlay machine (`inactive`, `drawing`, `click-through`, `frozen`), temporary global `Esc` exit while drawing/frozen, undo-after-clear, and live **two-way tool/color/stroke/radius/auto-shape sync** with the Whiteboard.

### Document, Presentation & Media Tools
- **PDF Workspace:** Drag-and-drop or browse local PDFs, offline `pdfjs-dist` rendering, zoom & page navigation, Pen/Highlighter/Eraser with width control, and non-destructive annotated PDF export via `pdf-lib`.
- **Presentation Mode:** Full-screen stage rendering live DPR-scaled Whiteboard elements, frame strip, keyboard navigation, laser pointer, and spotlight lens.
- **Screen & Audio Recording:** `desktopCapturer` + `MediaRecorder` with source refresh, disk-backed chunk streaming, SQLite recordings library, inline error reporting, and system FFmpeg detection.

### Storage & Optional LAN Sync
- **Native `.pcanvas` archives:** Portable ZIP format (`fflate`) bundling manifest, project metadata, pages, assets, and thumbnails with atomic temp-and-rename writes.
- **SQLite metadata & recovery:** Built-in `node:sqlite` (WAL mode, zero native ABI rebuilds) storing projects, pages, layers, assets, recordings, PDF annotations, templates, and settings — plus debounced crash-recovery snapshots.
- **Optional LAN collaboration host (`apps/server`):** Standalone Yjs + WebSocket server for local-network rooms with timing-safe room-token auth and disk persistence.

---

## 🧰 Technology Stack

| Layer | Technologies |
| --- | --- |
| **Desktop Shell** | Electron `36`, TypeScript `5.8`, Node.js `22+`, `electron-builder` |
| **Frontend UI** | React `19`, Vite `6`, Tailwind CSS `4`, Zustand `5`, Lucide React |
| **Canvas & Shape Engine** | Custom HTML5 Canvas studio, DPR-aware overlay engine, geometric draw-and-hold shape recognizer |
| **PDF & Media** | `pdfjs-dist` (offline rendering), `pdf-lib` (non-destructive export), `MediaRecorder`, `desktopCapturer`, FFmpeg detection |
| **Storage & Validation** | Built-in `node:sqlite` (WAL mode), `fflate` (ZIP `.pcanvas` archives), Zod `3.25` (IPC & schema validation) |
| **Monorepo & QA** | pnpm `10` workspaces, Turborepo `2`, Vitest `3` (`88` tests / `14` suites), Prettier, GitHub Actions CI |
| **Optional LAN Sync** | Yjs + WebSocket standalone server (`apps/server`) |

---

## ⌨️ Keyboard Shortcuts

| Scope | Shortcut | Action |
| --- | --- | --- |
| **Global / Overlay** | `Ctrl+Shift+A` | Toggle screen annotation overlay |
| | `Ctrl+Shift+X` | Toggle click-through (`Cursor`) mode |
| | `Ctrl+Shift+F` | Freeze / unfreeze current screen |
| | `Esc` | Exit annotation overlay (while drawing or frozen) |
| **Whiteboard Tools** | `V` / `M` / `C` / `H` | Move · Box Select · Circle Select · Hand Pan |
| | `B` / `K` / `E` / `I` | Brush/Pen · Marker · Eraser · Eyedropper |
| | `L` / `A` / `W` / `R` / `O` | Line · Arrow · Cable/Wireless · Rectangle · Circle/Ellipse |
| | `T` / `S` / `G` / `Shift+O` | Type Tool · Sticky Note · Upload Image · Objects Library |
| **Editing & Selection** | `[` / `]` | Decrease / increase brush or eraser size |
| | `Ctrl+C` / `Ctrl+X` / `Ctrl+V` | Copy · Cut · Paste |
| | `Ctrl+D` / `Ctrl+A` | Duplicate · Select all |
| | `Arrow` / `Shift+Arrow` | Nudge selection (`Shift` for larger step) |
| | `Del` / `Backspace` | Delete selected elements |
| | `Shift` (while rotating) | Snap rotation to `15°` increments |

---

## 🚀 Quick Start

**Prerequisites:** Node.js `>=22.0.0`, pnpm `>=9.0.0`.

```bash
git clone https://github.com/keshabakumar/project-canvas.git
cd project-canvas
pnpm install

pnpm test         # Run unit & integration tests (14 files, 88 tests)
pnpm typecheck    # Typecheck all 10 workspaces via Turborepo
pnpm build        # Build Electron main, sandboxed preload, and Vite renderer
pnpm dev          # Launch the desktop app locally
```

Additional commands:

```bash
pnpm package:win                         # Build unpacked Windows development package
pnpm --filter @project-canvas/server start  # Run the optional local LAN collaboration host
```

---

## 🏗️ Architecture

```mermaid
flowchart LR
  PC["Project Canvas Monorepo"] --> Desktop["apps/desktop\n(Electron + React + Vite)"]
  PC --> Server["apps/server\n(Optional LAN Yjs + WS)"]
  PC --> Pkgs["packages/*"]

  Desktop --> Main["Main Process\n(overlay, IPC, SQLite, autosave)"]
  Desktop --> Preload["Sandboxed Preload\n(typed contextBridge)"]
  Desktop --> Win1["Main Workspace"]
  Desktop --> Win2["Transparent Overlay"]
  Desktop --> Win3["Floating Pill Toolbar"]

  Pkgs --> WB["whiteboard"]
  Pkgs --> DC["drawing-core"]
  Pkgs --> OV["overlay"]
  Pkgs --> PDF["pdf-engine"]
  Pkgs --> ME["media-engine"]
  Pkgs --> PS["project-storage"]
  Pkgs --> ST["shared-types"]
```

```text
project-canvas/
├── apps/
│   ├── desktop/              # Electron main/preload/platform + React renderer (index, overlay, toolbar)
│   └── server/               # Optional local LAN collaboration host (Yjs + WebSocket)
├── packages/
│   ├── drawing-core/         # Geometry, stroke models, hit-testing, HiDPI crop, Auto-Shape recognition
│   ├── media-engine/         # Recording MIME selection and duration/size formatters
│   ├── overlay/              # DPR-aware HTML5 annotation canvas + hold-to-snap + undo-after-clear
│   ├── pdf-engine/           # Normalized PDF annotations + pdf-lib export pipeline
│   ├── project-storage/      # ZIP .pcanvas archive read/write + legacy JSON fallback
│   ├── shared-types/         # Zod schemas, IPC channels, DesktopAPI, overlay state & dock math
│   ├── ui/                   # Shared UI helpers and design tokens
│   └── whiteboard/           # Custom infinite canvas studio, PNG objects library, SVG export
└── docs/                     # Mindmap, screenshots, PRD, architecture, database, IPC, QA, release
```

---

## 🔒 Security & Privacy

Every `BrowserWindow` runs with `contextIsolation: true`, `nodeIntegration: false`, `sandbox: true`, and a strict Content Security Policy. All renderer-to-main communication travels through a typed `contextBridge` API with Zod runtime validation, payload size limits, and explicit OS permission checks before screen capture or microphone access. See [SECURITY.md](./SECURITY.md) for details.

---

## 📚 Documentation

| Document | Purpose |
| --- | --- |
| [**Project Mindmap**](./docs/PROJECT-MINDMAP.md) | Fast visual & file-path lookup guide across the entire codebase |
| [Product Requirements (PRD)](./docs/PRD.md) | Product goals, workspace modules, and local-only non-goals |
| [Architecture](./docs/ARCHITECTURE.md) | Process model, windows, overlay state machine, and package boundaries |
| [Data Model & Storage](./docs/DATABASE.md) | `.pcanvas` ZIP format, SQLite metadata tables, and crash safety |
| [IPC Contracts](./docs/IPC-CONTRACTS.md) | `DesktopAPI` surface and Zod validation rules |
| [Testing & QA Plan](./docs/TESTING.md) | Test matrix, critical scenarios, and performance targets |
| [Release Checklist](./docs/RELEASE-CHECKLIST.md) | Completed features vs. external signing, icons, and OS QA tasks |
| [Technical Blueprint](./Project_Canvas_Technical_Implementation_Blueprint.md) | Original deep-dive implementation blueprint |
| [Contributing](./CONTRIBUTING.md) | Setup, verification scripts, and pull request guidelines |
| [Security Policy](./SECURITY.md) | Security baseline and vulnerability reporting |

---

## License

Licensed under the [MIT License](./LICENSE) © 2026 Keshaba Kumar Maharana.
