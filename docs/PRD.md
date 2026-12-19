# Product Requirements Document (PRD)

**Product:** Project Canvas (working name)  
**Blueprint Version:** 1.0  
**Platforms:** Windows, macOS, Linux  
**Data Model:** Offline-first, local-only

## Core Capabilities

1. **Whiteboard (Primary)** — Infinite canvas built on `@excalidraw/excalidraw`, multiple pages, layers, undo/redo, PNG/SVG/PDF export.
2. **Screen Annotation Overlay (Primary)** — Transparent always-on-top overlay with explicit drawing, click-through, and freeze-screen modes across multiple monitors.
3. **Screenshot & Freeze Screen** — Full-screen, window, and region capture without losing active annotations.
4. **PDF Workspace** — PDF rendering via `pdfjs-dist` with a separate annotation layer, saving, and annotated export.
5. **Network Topology Toolkit** — Vendor-aware device library, connectors, interface labels (IP, VLAN, description), and topology templates.
6. **Presentation Mode** — Full-screen presentation frames, pointer, and spotlight.
7. **Screen & Audio Recording** — Capture screen + microphone via desktop capture APIs / MediaRecorder, post-processing via FFmpeg.
8. **LAN Collaboration (Planned)** — Local host runs Yjs + WebSocket server for peers on the same LAN with room credentials and presence.

## Main Navigation

1. Home
2. Whiteboard
3. Screen Annotation
4. Network Designer
5. PDF Workspace
6. Presentation
7. Recordings
8. Projects
9. Assets & Templates
10. Settings

## Explicit Non-Goals (Local-Only Edition)

- No user login or account system.
- No cloud sync or cloud storage.
- No public-internet multiplayer relay/signaling infrastructure.

## Design Tokens Baseline

- Theme: dark charcoal default, optional light theme
- Primary accent: blue
- Typography: Inter
- Icons: Lucide React
- Border radius: 8–12 px
- Motion: minimal and purposeful

## Open Decisions

- **PC-010:** Commercial licensing model and open-source license selection remain undecided.
