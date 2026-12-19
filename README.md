# Project Canvas

Local-first, cross-platform desktop visual productivity application combining an infinite whiteboard, transparent screen annotation, PDF markup, network topology design, presentation mode, and screen recording.

> **Status:** Architecture & implementation blueprint finalized (`v1.0`). Repository is currently scaffolded for Sprint 1 (desktop foundation).

## Product Foundation

| Decision | Value |
| --- | --- |
| Working Name | Project Canvas (temporary) |
| Platforms | Windows, macOS, Linux |
| Architecture | Offline-first, local-only data ownership |
| Distribution | Installer + portable builds where supported |
| Primary Workflow | Whiteboard + screen annotation |
| Additional Modules | Network topology toolkit, screenshot/freeze screen, PDF annotation, presentation, screen recording, LAN collaboration |
| License | Undecided (`PC-010`) — all rights reserved until finalized |

## Engineering Principles

1. **Offline-first:** Core functionality must not depend on internet access.
2. **Local data ownership:** Projects and recordings stay on the user's device.
3. **Modular architecture:** Major engines live in independent workspace packages.
4. **Cross-platform consistency:** Shared app logic with OS-specific adapters for desktop integration.
5. **Performance:** Smooth 60 FPS drawing and responsive screen annotation targets.
6. **Extensibility:** New tools integrate without rewriting the application shell.

## Planned Stack

- **Desktop runtime:** Electron (main / preload / platform adapters)
- **UI:** React, TypeScript, Vite, Tailwind CSS, shadcn/ui + Radix UI, Lucide React
- **State & validation:** Zustand, Zod
- **Engines:** `@excalidraw/excalidraw` (whiteboard), custom Canvas/SVG (overlay), `pdfjs-dist` (PDF rendering)
- **Storage:** `.pcanvas` ZIP-based project archives + SQLite (`better-sqlite3`, subject to ABI compatibility testing) for metadata & indexes
- **Media:** Desktop capture APIs + MediaRecorder, FFmpeg for post-processing
- **LAN collaboration (planned):** Yjs + WebSocket hosted locally on one peer
- **Tooling:** pnpm workspaces, Turborepo, Vitest, Playwright, ESLint, Prettier, Pino, `electron-builder`

## Repository Layout

```text
project-canvas/
├── apps/
│   ├── desktop/              # Electron main/preload/platform + React renderer
│   └── server/               # Optional future LAN collaboration host
├── packages/
│   ├── ui/                   # Reusable UI components & design tokens
│   ├── drawing-core/         # Drawing types, geometry, and tools
│   ├── whiteboard/           # Infinite canvas integration
│   ├── overlay/              # Transparent screen overlay & state machine
│   ├── pdf-engine/           # PDF rendering and annotation layer
│   ├── network-toolkit/      # Network device library & topology tools
│   ├── media-engine/         # Screenshot, freeze, recording & FFmpeg pipeline
│   ├── project-storage/      # .pcanvas archive format, SQLite & autosave
│   └── shared-types/         # Shared contracts & IPC schemas
├── resources/                # Static icons, fonts, network device assets, templates
├── docs/                     # PRD, architecture, database, IPC, and testing specs
├── scripts/                  # Build, release, and validation scripts
└── Project_Canvas_Technical_Implementation_Blueprint.md
```

## Documentation

- [Technical Implementation Blueprint](./Project_Canvas_Technical_Implementation_Blueprint.md)
- [Product Requirements (`docs/PRD.md`)](./docs/PRD.md)
- [Architecture (`docs/ARCHITECTURE.md`)](./docs/ARCHITECTURE.md)
- [Data Model & Storage (`docs/DATABASE.md`)](./docs/DATABASE.md)
- [IPC Contracts (`docs/IPC-CONTRACTS.md`)](./docs/IPC-CONTRACTS.md)
- [Testing & QA (`docs/TESTING.md`)](./docs/TESTING.md)
- [Security Policy (`SECURITY.md`)](./SECURITY.md)

## Getting Started (Sprint 1)

This repository currently contains the monorepo scaffold and specifications; dependencies are added incrementally starting in Sprint 1 rather than all upfront.

Prerequisites:
- Node.js LTS (`>=22.0.0`)
- pnpm (`>=9.0.0`)

```bash
# Once Sprint 1 dependencies are added:
pnpm install
pnpm dev
```

## Roadmap Summary

| Milestone | Scope | Estimate |
| --- | --- | --- |
| 0 | Engineering foundation (Electron + React shell) | Week 1 |
| 1 | Application UI & design system | Weeks 2–3 |
| 2 | Whiteboard engine, pages & `.pcanvas` storage | Weeks 4–6 |
| 3 | Transparent screen overlay & annotation tools | Weeks 7–9 |
| 4 | Screenshot & freeze-screen workflows | Week 10 |
| 5 | PDF viewer & annotation export | Weeks 11–12 |
| 6 | Network topology toolkit | Weeks 13–14 |
| 7 | Presentation mode | Week 15 |
| 8 | Screen & audio recording | Weeks 16–17 |
| 9 | LAN collaboration (Yjs + WebSocket) | Weeks 18–19 |
| 10 | Cross-platform packaging & release candidate | Weeks 20–22 |

*Estimates are indicative for a single full-time developer.*

## License

Undecided (`PC-010`). Until a license file is added, all rights are reserved by the author.
