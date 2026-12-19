# Project Canvas --- Technical Implementation Blueprint

**Document version:** 1.0\
**Status:** Product foundation finalized; implementation planning\
**Working name:** Project Canvas (temporary)\
**Platforms:** Windows, macOS, Linux

------------------------------------------------------------------------

## 1. Finalized Product Foundation

  -----------------------------------------------------------------------
  Decision                            Final value
  ----------------------------------- -----------------------------------
  Working name                        Project Canvas

  Product category                    Desktop visual productivity
                                      application

  Target audience                     Everyone

  Operating systems                   Windows, macOS, Linux

  Business model                      Undecided

  Distribution                        Installer + portable version where
                                      supported

  Cloud                               Local-only

  Primary experience                  Whiteboard + screen annotation

  Additional capabilities             Network topology toolkit, screen
                                      recording, screenshot/freeze
                                      screen, PDF annotation,
                                      presentation, collaboration

  Data ownership                      User's local device
  -----------------------------------------------------------------------

### Engineering principles

1.  **Offline-first:** Core functionality must not depend on internet
    access.
2.  **Local data ownership:** Users control their projects and
    recordings.
3.  **Modular architecture:** Major engines can be developed and tested
    independently.
4.  **Cross-platform consistency:** Shared application behavior with
    platform-specific desktop adapters.
5.  **Performance:** Smooth drawing and responsive screen annotation.
6.  **Extensibility:** New tools should not require rewriting the
    application.

------------------------------------------------------------------------

## 2. Recommended Technology Stack

  --------------------------------------------------------------------------
  Layer                   Technology                 Responsibility
  ----------------------- -------------------------- -----------------------
  Desktop runtime         Electron                   Native desktop windows
                                                     and OS integration

  Frontend                React + TypeScript         Application UI

  Build tooling           Vite                       Frontend development
                                                     and bundling

  Monorepo                pnpm workspaces +          Shared packages and
                          Turborepo                  build orchestration

  Styling                 Tailwind CSS               Design system and
                                                     styling

  UI components           shadcn/ui + Radix UI       Accessible controls

  Icons                   Lucide React               Interface icons

  State management        Zustand                    Application state

  Whiteboard foundation   `@excalidraw/excalidraw`   Initial whiteboard
                                                     engine

  Custom drawing          Canvas / SVG               Overlay and specialized
                                                     drawing

  PDF rendering           `pdfjs-dist`               PDF page rendering

  Local database          SQLite (`better-sqlite3`,  Project metadata and
                          subject to compatibility   indexes
                          testing)                   

  Validation              Zod                        Runtime data validation

  Recording               Desktop capture APIs +     Screen and audio
                          MediaRecorder where        capture
                          suitable                   

  Media processing        FFmpeg                     Encoding, trimming and
                                                     post-processing

  Testing                 Vitest                     Unit and package tests

  UI testing              Playwright                 End-to-end tests

  Packaging               electron-builder           Installers and portable
                                                     packages

  Code quality            ESLint + Prettier          Linting and formatting

  Logging                 Pino                       Structured application
                                                     logs
  --------------------------------------------------------------------------

### Dependency selection notes

-   Start with Excalidraw as an embedded whiteboard foundation; do not
    immediately fork the full project.
-   Keep the screen overlay and PDF annotation engines separate from the
    whiteboard engine.
-   Use PDF.js for rendering and build a separate annotation layer.
-   Keep large binary assets outside SQLite; store metadata and file
    references in the database.
-   Test native SQLite module rebuilds and ABI compatibility for every
    supported platform.
-   Use FFmpeg for post-processing rather than making it responsible for
    all live capture.
-   Pin compatible dependency versions in the lockfile.
-   Audit third-party licenses, fonts, icons, bundled assets and FFmpeg
    build configuration before distribution. Include third-party
    notices.

------------------------------------------------------------------------

## 3. Repository Architecture

Use a TypeScript monorepo with pnpm workspaces and Turborepo.

``` text
project-canvas/
├── apps/
│   ├── desktop/
│   │   ├── electron/
│   │   │   ├── main/
│   │   │   ├── preload/
│   │   │   └── platform/
│   │   ├── src/
│   │   │   ├── app/
│   │   │   ├── components/
│   │   │   ├── layouts/
│   │   │   ├── pages/
│   │   │   ├── stores/
│   │   │   └── styles/
│   │   └── package.json
│   └── server/
│       └── (optional future LAN collaboration host)
├── packages/
│   ├── ui/
│   ├── drawing-core/
│   ├── whiteboard/
│   ├── overlay/
│   ├── pdf-engine/
│   ├── network-toolkit/
│   ├── media-engine/
│   ├── project-storage/
│   └── shared-types/
├── resources/
│   ├── icons/
│   ├── fonts/
│   ├── network-devices/
│   └── templates/
├── docs/
│   ├── PRD.md
│   ├── ARCHITECTURE.md
│   ├── DATABASE.md
│   ├── IPC-CONTRACTS.md
│   └── TESTING.md
├── scripts/
│   ├── build/
│   ├── release/
│   └── validation/
├── package.json
├── pnpm-workspace.yaml
└── turbo.json
```

### Package responsibilities

  Package             Responsibility
  ------------------- -----------------------------------------------
  `ui`                Reusable interface components
  `drawing-core`      Drawing types, geometry and tools
  `whiteboard`        Infinite canvas integration
  `overlay`           Transparent screen overlay and input behavior
  `pdf-engine`        PDF rendering and annotations
  `network-toolkit`   Network device library and topology tools
  `media-engine`      Screenshot, recording and media processing
  `project-storage`   SQLite, project files and autosave
  `shared-types`      Shared application contracts

The desktop application coordinates these packages. It should not
contain all module implementation logic.

------------------------------------------------------------------------

## 4. Core Data Model and Project Format

### Native project format

Proposed extension: **`.pcanvas`**

Use a ZIP-based archive containing structured metadata and assets.

``` text
my-project.pcanvas
├── manifest.json
├── project.json
├── pages/
│   ├── page-001.json
│   └── page-002.json
├── assets/
│   ├── images/
│   ├── icons/
│   └── attachments/
├── thumbnails/
└── metadata/
    └── history.json
```

Benefits:

-   Portable and easy to back up.
-   Can be transferred between supported operating systems.
-   Supports embedded images and attachments.
-   Can be versioned and extended.
-   Does not require a cloud account.

Keep a separate autosave journal or recovery snapshot so a crash cannot
corrupt the only project copy.

### SQLite tables

  Table               Important fields / purpose
  ------------------- ----------------------------------------
  `projects`          id, name, path, created_at, updated_at
  `pages`             id, project_id, name, order_index
  `layers`            id, page_id, name, visible, locked
  `assets`            id, project_id, file_path, mime_type
  `recordings`        id, project_id, file_path, duration
  `pdf_documents`     id, project_id, source_path
  `annotations`       id, document_id, page_number, data
  `templates`         id, name, category, data
  `settings`          key, value
  `recent_projects`   project_id, last_opened_at

Canvas objects should primarily live in versioned page documents rather
than being independently persisted as individual SQLite rows. Use
periodic persistence and recovery snapshots instead of writing every
pointer event to disk.

### Shared drawing object contract

``` ts
type DrawingObject = {
  id: string;
  type:
    | "freehand"
    | "rectangle"
    | "ellipse"
    | "line"
    | "arrow"
    | "text"
    | "image"
    | "network-device";

  position: {
    x: number;
    y: number;
  };

  rotation: number;

  style: {
    stroke: string;
    fill?: string;
    strokeWidth: number;
    opacity: number;
  };

  layerId: string;
  metadata?: Record<string, unknown>;
};
```

Network objects can carry additional metadata:

``` ts
type NetworkDeviceMetadata = {
  vendor?: string;
  model?: string;
  hostname?: string;
  deviceType: string;
  interfaces?: Array<{
    name: string;
    ipAddress?: string;
    vlan?: number;
    description?: string;
  }>;
};
```

Do not force whiteboard, PDF and screen-overlay coordinates into one
coordinate system. They have different coordinate spaces and lifecycles.

------------------------------------------------------------------------

## 5. Desktop Process Architecture

Electron has two primary environments:

-   **Main process:** OS integration, windows, screen capture and native
    capabilities.
-   **Renderer process:** React interface and drawing UI.
-   **Preload:** Restricted bridge exposing approved desktop
    capabilities.

### Application windows

  Window                Purpose
  --------------------- -------------------------------
  Main window           Full application
  Overlay window        Transparent screen annotation
  Quick toolbar         Floating annotation controls
  Presentation window   Full-screen presentation

The overlay should have an independent lifecycle so minimizing or
closing the main workspace does not unexpectedly destroy an active
annotation session.

### IPC contract example

``` ts
interface DesktopAPI {
  overlay: {
    activate(): Promise<void>;
    deactivate(): Promise<void>;
    setClickThrough(enabled: boolean): Promise<void>;
    clear(): Promise<void>;
  };

  screenshot: {
    captureRegion(): Promise<string>;
    captureScreen(): Promise<string>;
  };

  project: {
    open(): Promise<string | null>;
    save(data: unknown): Promise<void>;
  };

  system: {
    getDisplays(): Promise<DisplayInfo[]>;
  };
}
```

This is a conceptual contract. Validate payloads, permissions and file
paths in the implementation.

### Security requirements

-   `contextIsolation: true`.
-   `nodeIntegration: false`.
-   Strict Content Security Policy.
-   No unrestricted IPC exposure.
-   Never expose `ipcRenderer` directly.
-   Never expose unrestricted filesystem access to React.
-   Validate IPC messages and payload sizes.
-   Request screen and microphone permissions explicitly.

### Overlay state machine

Model overlay states explicitly:

1.  **Inactive:** No active screen annotation.
2.  **Drawing mode:** Overlay receives pointer input.
3.  **Click-through mode:** Input passes to the application underneath.
4.  **Frozen screen mode:** Captured screen is displayed as a stationary
    background.

Use explicit state transitions rather than unrelated Boolean variables.

### Platform adapters

``` text
OverlayController
    ├── WindowsOverlayAdapter
    ├── MacOSOverlayAdapter
    └── LinuxOverlayAdapter
```

Transparent windows, global shortcuts, screen capture, display scaling
and input passthrough differ across operating systems. Linux Wayland may
restrict some window-management and capture behavior. Test X11 and
Wayland separately where supported.

------------------------------------------------------------------------

## 6. Local Collaboration Architecture

The product is local-only, but LAN collaboration can be supported
without cloud infrastructure.

### Local collaboration model

-   One computer creates a room and acts as host.
-   The host starts a local collaboration server.
-   Other computers connect using the host's LAN address and room
    credentials.
-   Yjs synchronizes drawing state.
-   Participants see live cursors and presence.
-   Room data is persisted on the host.
-   The host can close the room.

Recommended technologies:

-   Yjs for shared document state.
-   WebSocket for local network transport.
-   Local room authentication and permissions.
-   Persistent room state on the host.

**Scope limitation:** LAN collaboration does not require cloud hosting.
Public-internet collaboration is different and may require signaling,
NAT traversal and relay infrastructure. Do not promise public-internet
multiplayer in the local-only edition.

------------------------------------------------------------------------

## 7. Development Milestones

Indicative plan for one full-time developer:

  ------------------------------------------------------------------------
  Milestone                                 Estimate Deliverable
  --------------------- ---------------------------- ---------------------
  0\. Engineering                             Week 1 Working Electron +
  foundation                                         React desktop shell

  1\. Application UI                      Weeks 2--3 Navigable workspace
                                                     and design system

  2\. Whiteboard engine                   Weeks 4--6 Working whiteboard,
                                                     pages and project
                                                     storage

  3\. Screen overlay                      Weeks 7--9 Transparent overlay
                                                     and annotation tools

  4\. Capture and                            Week 10 Screenshot and freeze
  freeze                                             workflows

  5\. PDF engine                        Weeks 11--12 PDF viewer and
                                                     annotation export

  6\. Network toolkit                   Weeks 13--14 Device library and
                                                     topology designer

  7\. Presentation                           Week 15 Presentation frames,
                                                     pointer and spotlight

  8\. Recording                         Weeks 16--17 Screen/audio
                                                     recording and export

  9\. LAN collaboration                 Weeks 18--19 Local multiplayer
                                                     whiteboard

  10\. Production                       Weeks 20--22 Cross-platform builds
  release                                            and release candidate
  ------------------------------------------------------------------------

These are estimates, not fixed delivery commitments. Overlay
compatibility, recording and native module issues may extend the
schedule.

### Milestone acceptance criteria

**Engineering foundation** - Repository builds. - Electron main and
preload are separated. - Secure IPC works. - Main window launches.

**Whiteboard** - Drawing and erasing work. - Undo/redo works. - Projects
survive restarts. - Multiple pages work. - PNG, SVG and PDF export work.

**Screen overlay** - Transparent overlay works. - Drawing and
click-through modes work. - Underlying applications remain usable. -
Multiple monitors are supported. - Annotations can be cleared and
restored.

**Capture and freeze** - Full-screen, window and region capture. -
Freeze screen without losing annotations. - Return to live desktop
safely.

**PDF** - PDF rendering and navigation. - Annotation layer. - Save and
export annotated PDF.

**Network toolkit** - Device library. - Connectors and interface
labels. - Topology templates.

**Presentation and recording** - Full-screen presentation. -
Presentation frames and pointer. - Screen and microphone recording. -
Export and playback.

**Collaboration** - Room creation and joining. - Live document
synchronization. - Presence and permissions. - Reconnection and
recovery.

------------------------------------------------------------------------

## 8. Initial UI Implementation Plan

### Main application layout

``` text
┌─────────────────────────────────────────────────────────────┐
│ Project Canvas       Project Name      Undo  Redo  Export    │
├────────────┬──────────────────────────────────┬──────────────┤
│            │                                  │              │
│  Tools     │                                  │  Properties  │
│            │           Main Canvas            │              │
│  Select    │                                  │  Stroke      │
│  Pen       │       Drawing / Diagram          │  Fill        │
│  Marker    │                                  │  Opacity     │
│  Eraser    │                                  │  Position    │
│  Shapes    │                                  │              │
│  Text      │                                  │              │
│  Images    │                                  │              │
│            │                                  │              │
├────────────┴──────────────────────────────────┴──────────────┤
│ Page Navigation                         Zoom       Status    │
└─────────────────────────────────────────────────────────────┘
```

### Main navigation

1.  Home.
2.  Whiteboard.
3.  Screen Annotation.
4.  Network Designer.
5.  PDF Workspace.
6.  Presentation.
7.  Recordings.
8.  Projects.
9.  Assets & Templates.
10. Settings.

Keep the main interface uncluttered. Context-specific tools should
appear only when relevant.

### Home page

Include:

-   New Whiteboard.
-   Open Project.
-   Open PDF.
-   Start Screen Annotation.
-   Recent Projects.
-   Recent Recordings.
-   Templates.

Do not add login or cloud synchronization controls to the local-only
edition.

### Design system

  Element         Recommendation
  --------------- ---------------------------------
  Theme           Dark by default; light optional
  Primary color   Blue
  Background      Dark charcoal
  Cards           Subtle dark surfaces
  Borders         Thin neutral borders
  Typography      Inter
  Icons           Lucide
  Corners         8--12 px
  Animation       Minimal and purposeful

Use design tokens so theme changes do not require editing individual
components.

------------------------------------------------------------------------

## 9. Testing and Quality Assurance

### Test environments

  Platform   Initial test environments
  ---------- ------------------------------------------------
  Windows    Windows 10 and 11
  macOS      Supported Intel and Apple Silicon environments
  Linux      Ubuntu and Fedora initially

Validate platform-specific behavior throughout development rather than
waiting until release.

### Critical test scenarios

**Drawing** - Rapid pen strokes. - Large canvas. - Hundreds of
objects. - Multiple undo/redo operations. - Save and reopen. - High-DPI
display.

**Overlay** - Full-screen browser. - PDF viewer. - Video player. -
Multiple monitors. - Different display scaling. - Click-through
behavior. - Full-screen application transitions.

**Recording** - Screen and microphone together. - Long recording
sessions. - Low disk space. - Application shutdown during recording. -
Export and playback.

**Storage** - Unexpected application crash. - Interrupted save. -
Corrupted project recovery. - Large embedded assets.

### Initial performance targets

These are engineering goals to benchmark, not guarantees.

  Metric                      Target
  --------------------------- ---------------------------------------------
  Basic application startup   Under 3 seconds
  Drawing responsiveness      60 FPS target
  Toolbar response            Under 100 ms
  Autosave                    Background, without visible interruption
  Data recovery               Recover last valid saved state
  Memory                      Avoid unbounded growth during long sessions

------------------------------------------------------------------------

## 10. Distribution and Packaging

  OS        Installer          Portable / alternative
  --------- ------------------ ---------------------------
  Windows   `.exe` installer   Portable `.exe`
  macOS     `.dmg`             `.zip` application bundle
  Linux     `.deb` / `.rpm`    AppImage

Additional requirements:

-   Windows code signing when ready for public distribution.
-   macOS signing and notarization.
-   Linux packaging and desktop integration.
-   Offline installation must remain possible.
-   Automatic updates can be considered later.

A successful build does not guarantee identical runtime behavior across
operating systems. Test the actual packaged application on each target
OS.

------------------------------------------------------------------------

## 11. Engineering Decisions Register

  ID       Decision                            Status
  -------- ----------------------------------- -----------
  PC-001   Electron desktop framework          Approved
  PC-002   React + TypeScript                  Approved
  PC-003   pnpm monorepo                       Approved
  PC-004   Excalidraw whiteboard foundation    Approved
  PC-005   Independent overlay engine          Approved
  PC-006   SQLite local persistence            Approved
  PC-007   Local-only architecture             Approved
  PC-008   LAN collaboration                   Planned
  PC-009   Installer + portable distribution   Approved
  PC-010   Commercial licensing model          Undecided

------------------------------------------------------------------------

## 12. Initial Development Sprint

### Sprint 1 --- Desktop foundation

**Objective:** Get Project Canvas running as a real desktop application.

-   [ ] Create `project-canvas` monorepo.
-   [ ] Configure pnpm workspaces.
-   [ ] Configure Electron main process.
-   [ ] Configure secure preload bridge.
-   [ ] Configure React + TypeScript + Vite.
-   [ ] Create main application window.
-   [ ] Implement dark and light themes.
-   [ ] Create sidebar navigation.
-   [ ] Create top toolbar.
-   [ ] Create initial home dashboard.
-   [ ] Build first Windows development package.

**Sprint deliverable:** A working desktop application with its initial
UI and secure Electron architecture.

### Initial setup commands

Use a supported Node.js LTS release and pnpm.

``` bash
mkdir project-canvas
cd project-canvas

pnpm init

pnpm add -D turbo typescript prettier eslint

mkdir -p apps/desktop
mkdir -p packages
mkdir -p docs
mkdir -p resources
```

Initial frontend dependencies:

``` bash
pnpm add react react-dom zustand zod
pnpm add lucide-react
pnpm add @excalidraw/excalidraw
pnpm add pdfjs-dist
```

Desktop and build dependencies:

``` bash
pnpm add -D electron vite
pnpm add -D electron-builder
pnpm add -D @vitejs/plugin-react
pnpm add -D typescript
```

Do not install every dependency from the full stack immediately. Add
native modules, SQLite and media dependencies when their modules are
ready.

------------------------------------------------------------------------

## 13. Recommended Implementation Order

1.  Build a professional desktop shell.
2.  Make the whiteboard fully functional.
3.  Build the transparent screen overlay.
4.  Make both drawing experiences work together.
5.  Add PDF, network diagrams, screenshots and recording.
6.  Add presentation and local multiplayer.
7.  Package and validate all three operating systems.

### Project development rule

Do not move to the next major module until the previous module has a
working implementation and passes its acceptance tests.

### First concrete deliverable

A working Project Canvas desktop application with:

-   Initial UI.
-   Secure Electron architecture.
-   React + TypeScript frontend.
-   Main application window.
-   Sidebar and toolbar.
-   Dark and light themes.
-   Windows development build.

------------------------------------------------------------------------

**Document end --- Project Canvas Technical Implementation Blueprint
v1.0**
