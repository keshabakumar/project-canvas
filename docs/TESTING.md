# Testing & QA Plan

## Tooling

- **Unit & package tests:** Vitest
- **End-to-end tests:** Playwright (Electron launch + UI flows)

## Target Test Matrix

| Platform | Initial Environments | Notes |
| --- | --- | --- |
| Windows | Windows 10, Windows 11 | NSIS installer + portable `.exe` |
| macOS | Intel & Apple Silicon | Test notarization, screen recording & mic permissions |
| Linux | Ubuntu & Fedora | Test **X11 and Wayland separately** for overlay & capture |

## Critical Scenarios

- **Drawing:** rapid strokes, large canvases, hundreds of objects, undo/redo, save/reopen, high-DPI rendering.
- **Overlay:** over full-screen browser, PDF viewer, video player; multi-monitor; mixed display scaling; click-through; freeze/unfreeze transitions.
- **Recording:** screen + microphone sync, long sessions, low disk space, crash/shutdown during recording, export playback.
- **Storage:** crash mid-write, interrupted save, corrupted archive recovery, large embedded assets.

## Initial Performance Targets

| Metric | Target |
| --- | --- |
| Basic startup | < 3 seconds |
| Drawing frame rate | 60 FPS |
| Toolbar response | < 100 ms |
| Autosave | Background, non-blocking |
| Recovery | Restore last valid saved state |
| Memory | Bounded growth over long sessions |

Always validate packaged builds on each target OS—not only dev builds.
