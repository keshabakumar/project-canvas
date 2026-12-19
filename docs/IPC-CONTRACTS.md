# IPC Contracts

All communication between Electron renderer and main processes flows through a typed, restricted preload bridge (`contextBridge`, `sandbox: true`). Channel names and Zod schemas live in `packages/shared-types/src/index.ts`.

## Channel Groups (`IPC_CHANNELS`)

| Group | Channels |
| --- | --- |
| **Overlay** | `overlay:activate`, `deactivate`, `set-click-through`, `set-frozen`, `set-display`, `get-active-display-id`, `active-display-changed`, `get-toolbar-dock`, `toolbar-dock-changed`, `set-toolbar-popover`, `clear`, `action`, `action-requested`, `set-tool-state`, `get-tool-state`, `tool-state-changed`, `open-whiteboard`, `navigate-whiteboard`, `get-state`, `state-changed`, `clear-requested` |
| **Screenshots** | `screenshot:capture-screen`, `save-screen`, `save-region` |
| **Projects & Recovery** | `project:open`, `save`, `get-recent`, `pick-pdf`, `save-autosave`, `list-recoverable`, `restore-recovery`, `discard-recovery` |
| **PDF** | `pdf:read-bytes`, `save-annotated` |
| **Recordings** | `recording:list-sources`, `start`, `append-chunk`, `stop`, `list`, `delete`, `reveal` |
| **System & Theme** | `system:get-displays`, `get-app-info`, `check-ffmpeg`, `theme:set` |

## Overlay Tool State Sync (`OverlayToolStateSchema`)

Live two-way sync between the Whiteboard Studio and the floating Annotation toolbar shares:

- Active tool (`pen`, `marker`, `eraser`, `line`, `arrow`, `rect`, `ellipse`, `text`, `sticky`, etc.)
- `color`, `strokeWidth`, `borderRadius` (`0–64px`), and `autoShape` boolean
- Popover state (`"none" | "draw" | "shapes" | "color" | "actions" | "displays"`)

## Security & Validation Rules

1. Never expose `ipcRenderer` directly to the renderer.
2. Validate every inbound payload with Zod schemas in the main process.
3. Enforce payload size limits on all IPC channels.
4. Never accept arbitrary filesystem paths from the renderer without dialog/allowlist validation.
5. Check and surface OS permission prompts explicitly (screen capture, microphone, accessibility/global shortcuts on macOS).
6. Keep `contextIsolation: true`, `nodeIntegration: false`, `sandbox: true`, and strict CSP enabled on all windows.
