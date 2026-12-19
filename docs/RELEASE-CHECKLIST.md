# Release & Production Readiness Checklist

This checklist tracks what is **implemented in code** vs. what requires **external certificates, hardware, or product decisions** before public distribution.

## Implemented & Verified in Codebase

- [x] Monorepo architecture (`pnpm` workspaces + `Turborepo`)
- [x] Electron main/preload/renderer separation (`contextIsolation: true`, `nodeIntegration: false`, `sandbox: true`, strict CSP)
- [x] Compact `36px` top menu/nav bar with dark charcoal default + light theme across all 8 navigation routes and direct `Annotate` on/off toggle
- [x] Custom HTML5 Canvas Whiteboard Studio (no Excalidraw) with single-column `42px` Photoshop-style toolbox, multi-page tabs, on-demand `Properties` & `Layers` popovers, and right-click context/tool menus
- [x] Rectangle & Circle shapes with adjustable rectangle corner radius (`0–64px`), element rotation (`Shift` `15°` snap), Box & Circle selection, floating selection pill, and draw-and-hold Auto-Shape recognition (`~0.6s`)
- [x] Board color presets + checkerboard `Transparent` board, separate `Transparent` stroke/fill toggle + opacity slider, and alpha-transparent PNG/SVG export
- [x] Persistent PNG Objects library (12 built-in offline stamps + custom uploads)
- [x] Portable ZIP `.pcanvas` archive format (`fflate`) with schema v1 validation & legacy JSON compatibility
- [x] Built-in SQLite metadata index (`node:sqlite`, WAL mode, 10 metadata tables)
- [x] Debounced crash-safe autosave recovery journal + Restore/Discard banner
- [x] Categorized floating annotation pill (`298×35px`) with auto horizontal↔vertical edge docking, multi-display drag/selector, 5 grouped popovers (`draw`, `shapes`, `color`, `actions`, `displays`), direct **Open Whiteboard** button, and live two-way tool sync
- [x] 4-state overlay machine (`inactive`, `drawing`, `click-through`, `frozen`), undo-after-clear, and global shortcuts (`Ctrl+Shift+A`, `Ctrl+Shift+X`, `Ctrl+Shift+F`, temporary `Esc`)
- [x] Full-screen & HiDPI-clamped region PNG screenshot capture + freeze-screen mode
- [x] PDF workspace (drag-drop, `pdfjs-dist` rendering, Pen/Highlighter/Eraser, `pdf-lib` export)
- [x] Presentation mode (live DPR-scaled Whiteboard canvas slides, frame strip, keyboard navigation, laser pointer, spotlight, fullscreen)
- [x] Screen & microphone recording (`desktopCapturer` + `MediaRecorder` + source refresh + disk-backed chunk streaming + SQLite library + FFmpeg PATH detection)
- [x] Local LAN collaboration host (`apps/server`: Yjs + WebSocket + timing-safe room token auth + disk persistence)
- [x] Unit test suite (`49/49` passing across `9` test files) & GitHub Actions CI workflow (`.github/workflows/ci.yml`)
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
