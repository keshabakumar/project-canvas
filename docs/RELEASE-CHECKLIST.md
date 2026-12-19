# Release & Production Readiness Checklist

This checklist tracks what is **implemented in code** vs. what requires **external certificates, hardware, or product decisions** before public distribution.

## Implemented & Verified in Codebase

- [x] Monorepo architecture (`pnpm` workspaces + `Turborepo`)
- [x] Electron main/preload/renderer separation (`contextIsolation: true`, `nodeIntegration: false`, `sandbox: true`, strict CSP)
- [x] Dark charcoal default + light theme shell across all 10 navigation views
- [x] Multi-page `@excalidraw/excalidraw` whiteboard (add / inline rename / delete pages)
- [x] Portable ZIP `.pcanvas` archive format (`fflate`) with schema v1 validation & legacy JSON compatibility
- [x] Built-in SQLite metadata index (`node:sqlite`, WAL mode, all 10 blueprint tables)
- [x] Debounced crash-safe autosave recovery journal + Restore/Discard banner
- [x] Separate always-on-top Quick Toolbar window + transparent overlay window + 4-state machine
- [x] Undo-after-clear annotation restoration & global shortcuts (`Ctrl+Shift+A`, `Ctrl+Shift+X`, `Ctrl+Shift+F`)
- [x] Full-screen & HiDPI-clamped region PNG screenshot capture + freeze-screen mode
- [x] PDF workspace (`pdfjs-dist` rendering + normalized annotation layer + `pdf-lib` export)
- [x] Network topology toolkit (device catalog, IP/VLAN inspector, starter templates, SVG/JSON export)
- [x] Presentation mode (frame strip, keyboard navigation, laser pointer, spotlight, fullscreen)
- [x] Screen & microphone recording (`desktopCapturer` + `MediaRecorder` + disk-backed chunk streaming + SQLite library + FFmpeg PATH detection)
- [x] Local LAN collaboration host (`apps/server`: Yjs + WebSocket + timing-safe room token auth + disk persistence)
- [x] GitHub Actions CI workflow (`.github/workflows/ci.yml`)
- [x] `electron-builder.yml` targets configured for Windows (`nsis`, `portable`), macOS (`dmg`, `zip`), and Linux (`AppImage`, `deb`)

## External / Manual Release Items (Cannot Be Automated Here)

- [ ] **Licensing decision (`PC-010`):** Finalize commercial vs. open-source license and add `LICENSE` + third-party notices.
- [ ] **FFmpeg distribution audit:** If bundling FFmpeg inside installers later, select an LGPL build (avoid GPL codecs unless license permits).
- [ ] **App icons:** Replace default Electron icon with finalized `.ico` (Windows), `.icns` (macOS), and `.png` (Linux) assets under `resources/icons/`.
- [ ] **Windows code signing:** Configure EV/OV signing certificate for `electron-builder` NSIS & portable `.exe`.
- [ ] **macOS signing & notarization:** Configure Apple Developer ID certificate and notarization credentials; validate Screen Recording & Microphone prompts on Intel + Apple Silicon.
- [ ] **Linux OS verification:** Test packaged `AppImage` / `.deb` on Ubuntu and Fedora under **X11 and Wayland separately** (note Wayland restricts global overlay placement).
- [ ] **Multi-monitor mixed-DPI QA:** Physically test 100% + 150%/200% displays with overlay, freeze screen, and screenshot region capture.
- [ ] **E2E tests:** Add Playwright Electron launch tests once packaged binaries are built on target OS runners.
