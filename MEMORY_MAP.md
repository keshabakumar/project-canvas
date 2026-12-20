# Project Memory Map

> Durable cross-session memory, auto-loaded by OpenCode via `opencode.json`.
> Update this file before ending any turn with work completed.
> A new session should resume from **Current resume point** unless the user supplies a new instruction.

Last updated: 2026-12-20 22:13
Repo: `C:\Users\kesha\Desktop\White board + pen`
Latest commit: `0b29063 feat: add desktop cursor pan and marquee gestures`
Worktree: audit memory update pending; `UPD-20261220-010` and combined-cursor code are committed locally.

## Current resume point

- **Status:** Added Windows Desktop Cursor gestures: normal left-click passes through, left-hold-drag pans the canvas, and double-left-hold-drag creates a rectangular marquee (`BUG-20261220-006`). Tests/build/package pass; direct gesture visual confirmation remains.
- **Last request:** Fix the cursor mode so Windows controls are clickable without a separate enable option.
- **Next action:** Visually verify pan/marquee release behavior in the portable EXE, then close or keep `BUG-20261220-006` as verified.
- **Blockers:** None.

## Active tasks

- [ ] Optional: earlier visual smoke checks for minimap, Draw popover, and overlay Redo.
- [ ] Discuss/pick priority among remaining static-review bug candidates below.

## Bug candidates from static review (not yet runtime-confirmed)

- **Overlay undo/redo/eraser history** (`packages/overlay/src/index.tsx`, `undo`/`redo`/eraser handlers): eraser edits push whole prior stroke arrays into `redoStack`; `undo()` simply slices the last stroke, so undo after erasing can remove a different stroke or do nothing. Dragging the eraser across strokes mutates state without consistent snapshots. `clear`/`undo`/`redo` rely on nested `setState` inside updaters.
- **Whiteboard eraser drag persistence** (`packages/whiteboard/src/index.tsx`, eraser pointer handlers): pointerdown uses `commitElements`/`schedulePersist`, but pointermove uses raw `setElements` without scheduling persistence, and pointerup returns without persisting an eraser drag. Later erasures in one drag can be missing from saved scenes after reload; undo history records only the initial snapshot.
- **Whiteboard rotate/resize/move history** (`packages/whiteboard/src/index.tsx`, `handlePointerUp`, `handleUndo`/`handleRedo`): rotate/resize pointerup pushes the post-edit `elements` rather than the pre-edit snapshot, and these paths plus dragGroup do not clear `redoStack`; redo can replay stale states. `handleUndo`/`handleRedo` also nest state updates inside updaters.
- **IPC arbitrary-path exposure (security)** (`apps/desktop/electron/main/ipc.ts`): `projectOpen`, `projectSave`, `pdfReadBytes`, and `recordingReveal` accept renderer-supplied paths with only partial extension checks; compare with the `SECURITY.md` path-validation baseline. Needs threat-model confirmation.
- **Stale release docs** (`docs/RELEASE-CHECKLIST.md`): still says `49/49` tests across `9` files and `298×35px` pill; current suite is 85 tests across 14 files and the pill includes direct Redo.

## Completed tasks

### 2026-12-20 — Combined annotation cursor button (`UPD-20261220-010`)

- Merged the two adjacent cursor buttons in `apps/desktop/src/toolbar-main.tsx` into one **Cursor & Select** button opening a unified popover (`Desktop cursor` `ON`/`OFF` toggle + `Move`, `Box`, `Circle`, `Hand`).
- Tightened toolbar length (`584` → `548` single / `614` → `578` multi) and updated `select` popover fallback (`188×142`) in `apps/desktop/electron/main/overlay-manager.ts`.
- Project record: added `UPD-20261220-010`; registered in `project-records/INDEX.md`.

### 2026-12-20 — Annotation shortcuts fix across overlay and toolbar (`BUG-20261220-004`)

- Created `apps/desktop/src/lib/annotation-shortcuts.ts` shared by both `overlay-main.tsx` and `toolbar-main.tsx` for all tool keys (`V`, `M`, `C`, `H`, `B`/`P`, `K`, `E`, `I`, `L`, `A`, `W`, `R`, `U`, `O`, `N`, `T`, `S`), `Shift+O` (Objects Library), `G` (Upload Image), `X` (swap colors), `D` (reset colors), `[`/`]` (stroke width), `Ctrl+Z`/`Ctrl+Shift+Z`/`Ctrl+Y` (undo/redo), `+`/`-`/`Ctrl+0` (zoom), and `Esc` (close popover first, then click-through), with typing-target guard and auto-wake from click-through.
- Added `overlay:toggle-toolbar-popover` / `overlay:trigger-upload-image` IPC channels across `shared-types`, `overlay-manager.ts`, `ipc.ts`, and `preload/index.ts`; updated `syncEscapeShortcut` to close open popovers first.
- Project record: added `BUG-20261220-004`; registered in `project-records/INDEX.md`.

### 2026-12-20 — `Shift+O` shortcut for Objects Library (`UPD-20261220-008`)

- Added `Shift+O` toggle for Objects Library in `packages/whiteboard/src/index.tsx` and `apps/desktop/src/toolbar-main.tsx` (plus `Esc` to close toolbar popovers), with `Shift+O` tooltip/badges.
- Updated shortcuts in `apps/desktop/src/pages/ModuleWorkspacePages.tsx` (Settings), `apps/desktop/src/pages/ScreenAnnotationPage.tsx`, and `README.md` (also noted `W` Cable/Wireless).
- Project record: added `UPD-20261220-008`; registered in `project-records/INDEX.md`.

### 2026-12-20 — Windows x64 `.exe` installer and portable build (`UPD-20261220-007`)

- `apps/desktop/electron-builder.yml`: configured NSIS installer (`oneClick: false`, `perMachine: false`, `allowToChangeInstallationDirectory: true`, `createDesktopShortcut: true`, `createStartMenuShortcut: true`).
- `package.json` & `apps/desktop/package.json`: added `package:win:exe` script (`pnpm run build && electron-builder --win`).
- Built `apps/desktop/release/Project Canvas Setup 0.1.0.exe` (109.74 MB) and `apps/desktop/release/Project Canvas 0.1.0.exe` (96.03 MB).
- Project record: added `UPD-20261220-007`; registered in `project-records/INDEX.md`.

### 2026-12-20 — Exact minimap preview + minimize, background annotation on close, full annotation toolbar (`UPD-20261220-006`)

- `packages/whiteboard/src/minimap.tsx` & `packages/whiteboard/src/index.tsx`: extracted shared `drawBoardBackground(...)` (dots, lines, ruled paper, ruler grid, transparent checkerboard) and passed `renderScene` + `renderVersion` (`imageLoadVersion`) so minimap draws the exact page (cables, shapes, brush styles, text fonts, sticky notes, rotation/flip, border radius, images, device labels, cable interface badges). Added persisted Minimize/Expand toggle pill (`project-canvas.minimap-minimized`).
- `apps/desktop/electron/main/{index.ts,overlay-manager.ts,ipc.ts}` & `apps/desktop/electron/preload/index.ts`: closing `mainWindow` keeps the floating annotation toolbar alive (auto-opening in `click-through` if inactive); `window-all-closed` waits while toolbar is open; clicking `Close annotation` (`X`) quits the app when `mainWindow` is closed; `Escape` drops to `click-through` instead of quitting; `Dashboard` and `Whiteboard` buttons restore/recreate `mainWindow` (`ensureMainWindow`); `second-instance` restores `mainWindow`.
- `packages/shared-types/src/index.ts`, `packages/drawing-core/src/index.ts`, `packages/overlay/src/index.tsx`, `apps/desktop/src/{overlay-main.tsx,toolbar-main.tsx,App.tsx}`: full Whiteboard toolbox parity in Annotation overlay & floating toolbar (`584px` single / `614px` multi-display) — Select/Box/Circle/Pan, Pen (6 brushes + Auto-Shape), Highlighter, Eyedropper, Line, Arrow, Cable (8 types + dual-wave wireless), Rect (corner radius), Circle, Text, Sticky Note, Eraser, Zoom In/Out/Reset, Objects Library, Upload Image, FG/BG Color Wells + Swap + Transparent, Undo/Redo, More Actions, Multi-Display, Dashboard (`Home`), Whiteboard, Exit — with `ResizeObserver` popover sizing (zero clipping).
- Project record: added `UPD-20261220-006`; registered in `project-records/INDEX.md`.

### 2026-12-20 — Inline rename & Alt menu fix, Cable popover, dual-wave wireless, sticky auto-resize, pen brushes, text fonts

- `packages/whiteboard/src/index.tsx`: fixed `inlineLabelEdit` focus/select `useEffect` to depend on `inlineEditKey` (`kind:id:field`) instead of the full object (stopped every keystroke from re-selecting and overwriting prior chars); added `cablePickerOpen` popover directly under the `Cable` toolbox button and removed duplicate `Cables` tab from Objects; upgraded `wireless` canvas drawing to dual intersecting sinusoidal waves; wired `applyStickyAutoSize`, 6 pen brush styles (`Classic`, `Calligraphy`, `Fountain`, `Pencil`, `Brush`, `Dashed`), and 5 text font styles + Bold/Italic (`Sans`, `Serif`, `Mono`, `Script`, `Display`, `B`, `I`); bumped tall right-click tool menu clamp height to `540` with scrollable `maxHeight: calc(100vh - 16px)`.
- `apps/desktop/electron/main/index.ts`: called `Menu.setApplicationMenu(null)`, set `autoHideMenuBar: false`, and called `win.setMenuBarVisibility(false); win.removeMenu()` so `Alt` never opens a duplicate native menu bar.
- `packages/whiteboard/src/engine.ts` (+ `engine.test.ts`): added `BrushStyle`, `BRUSH_STYLES`, `sampleDualSineWaves()`, `fontFamily`/`fontBold`/`fontItalic`/`brushStyle` on `CanvasElement`, and SVG export for dual-wave wireless, brush styles, and text font styles (18 tests).
- `packages/whiteboard/src/text-layout.ts` (+ `text-layout.test.ts`): added `TextFontStyle`, `TEXT_FONT_OPTIONS`, `getTextFontFamily()`, italic/family-aware `textFontSpec()`, and `computeStickyAutoSize()` (7 tests).
- `packages/whiteboard/src/object-library.ts`: updated `cable-wireless` preview icon to dual intersecting sine waves.
- `apps/desktop/src/pages/PresentationPage.tsx`: renders dual intersecting sinusoidal waves for wireless links.
- Project records: added `BUG-20261220-003` and `UPD-20261220-005`; registered in `project-records/INDEX.md`.

### 2026-12-20 — Compact devices, inline editing, edge-attached cables (visually verified)

- `packages/whiteboard/src/object-library.ts`: added `BUILT_IN_OBJECT_MAX_DIMENSION = 44`, `computePlacedImageSize(naturalWidth, naturalHeight, withLabel)`; labeled built-in devices fit within 44×44 preserving aspect, uploaded unlabeled images keep 240/64/48 rules.
- `packages/whiteboard/src/index.tsx`: double-click device image or label opens an inline device-name editor; Enter/blur commits one undo step + persist, Escape cancels; empty names hide the label and renames enable it. Double-click a cable From/To interface badge opens an inline interface editor (`Edit From port` / `Edit To port`); double-click a short badge-less cable opens Properties. Properties inputs and hints updated for device names and cable interfaces.
- `packages/whiteboard/src/network-labels.ts`: device label/badge anchors, world transforms, rotation/flip-aware hit testing.
- `packages/whiteboard/src/engine.ts`: centralized `DEVICE_LABEL_OFFSET_Y = 13`, added `getElementEdgePoint`, `syncConnectedCables`, SVG/export label alignment, cable layer naming helpers. Connected cables snap to device edges on drag, resize, rotate, geometry property edits, and load; `parseInitialElements` migrates old center-attached cable scenes on load.
- `packages/whiteboard/src/engine.test.ts` expanded to 16 tests, plus `network-labels.test.ts` (4) and `object-library.test.ts` (3).
- Project records: added `BUG-20261220-002`, `UPD-20261220-004`; updated `BUG-20261220-001` (verified) and `UPD-20261220-003` (click/bounds verified, native library drag/drop pending); registered in `project-records/INDEX.md`.

### 2026-12-20 — Whiteboard text editor fixes (visually verified)

- `packages/whiteboard/src/text-layout.ts`: default font size 18, 2px padding, 1.3 line-height, `computeTextAutoSize`, `fitTextFontSize` (max 400/min 2) with injectable width measurement; 6 tests in `text-layout.test.ts`.
- `packages/whiteboard/src/index.tsx`: inline editor transparent with no border/outline; `applyTextAutoSize` grows/shrinks box while typing; resize applies `applyFittedTextFont`; fitted `fontSize` persists on the element.
- Electron visual check: transparent background/border, box grew `96×28` → `217×51` for two lines and committed as a text layer.

### 2026-12-20 — Whiteboard object bounds, centered insertion, drag-and-drop

- Added `packages/whiteboard/src/image-trim.ts` (alpha bounds scan + tight SVG root viewBox/width/height rewrite with 1px source padding) and 6 tests in `image-trim.test.ts`.
- Built-in starter SVGs are alpha-trimmed on insertion and cached; selection pad stays 6px.
- Click insertion centers within the free canvas area excluding the open Objects popover (306px inset capped at 45% viewport width) with centered 5×5 stagger; drop insertion uses `toWorld` at pointer.
- Uploaded/starter tiles are draggable via `objectDragRef` + `application/x-project-canvas-object`; canvas `dragover`/`drop` center at drop point.
- Project records `BUG-20261220-001` and `UPD-20261220-003` created and registered.

### 2026-12-20 — Whiteboard minimap, popover clipping, Redo button

- Added `packages/whiteboard/src/minimap.tsx` and `minimap-utils.ts` (page label/zoom %, simplified scene, viewport indicator, click/drag panning), 5 tests.
- Added shared `ToolbarPopoverSize` schema + renderer measurement IPC + `OverlayManager.setToolbarPopover` resize/clamp; fallback conservative sizing.
- Added direct Redo button beside Undo in `apps/desktop/src/toolbar-main.tsx`; removed More-menu duplicate. Whiteboard top bar already had Undo/Redo.
- Commit `a952809` contains broader whiteboard/overlay baseline work; use `git show --stat a952809`.

### 2026-12-20 — Project records folder

- Added `project-records/` audit trail with `INDEX.md`, category folders (`bugs/`, `updates/`, `breakages/`, `security/`), templates, and README.
- Extended `AGENTS.md` requiring record creation/update and index registration.

## Verification

- 2026-12-20 21:29: Full suite 89/89; typecheck 16/16; build 9/9; PDF focused tests 3/3.
- 2026-12-20 21:29: Portable EXE started with a `Project Canvas` process; NSIS and portable EXEs rebuilt at 109.75 MB and 96.03 MB.
- 2026-12-20 Commit `2488e70`: `pnpm test` 88/88, `pnpm typecheck` 16/16, `pnpm build` 9/9; pushed to `origin/main`.
- 2026-12-20 `pnpm package:win:exe`: rebuilt `apps/desktop/release/Project Canvas Setup 0.1.0.exe` (109.75 MB) and `apps/desktop/release/Project Canvas 0.1.0.exe` (96.03 MB).
- 2026-12-20 Native HTML5 drag/drop: a Router tile dragged from the Objects library onto the whiteboard canvas created `Layers (1)`, selected the inserted object, and marked the scene unsaved at target `{558,270.5}`.
- 2026-12-20 20:02 `pnpm typecheck`: **16/16**; `pnpm build`: **9/9**.
- 2026-12-20 20:02 Electron check (`verify-single-cursor.cjs`): `PILL_INFO: {"winW":548,"pillW":496,"pillClipped":false,"cursorBtnCount":1}`, `POPOVER_INFO: {"open":true,"clippedTop":false,"hasDesktopCursor":true,"hasMove":true,"hasBox":true,"hasCircle":true}`, `AFTER_DESKTOP_CLICK: click-through` (screenshot `r4-single-cursor-popover.png` confirms `Hand` in grid).
- 2026-12-20 19:06 `pnpm test`: **88/88 (14 files)**; `pnpm typecheck`: **16/16**; `pnpm build`: **9/9**.
- 2026-12-20 19:07 Electron shortcut check (`verify-annotation-shortcuts.cjs`):
  - `OVERLAY_SHORTCUTS`: `{"r":"rect","o":"ellipse","w":"cable","e":"eraser","width":{"wBefore":3.5,"wAfterInc":4.5,"wAfterDec":3.5},"swapWorked":true,"shiftOOpenFromOverlay":true,"shiftOCloseFromOverlay":true}`
  - `TOOLBAR_SHORTCUTS`: `{"b":"pen","t":"text","s":"sticky","u":{"tool":"rect","radius":16},"shiftOOpen":true,"escClosedPopover":true,"stillDrawingAfterFirstEsc":true,"wakeFromClickThrough":true}`
  - `TYPING_GUARD`: `{"typedSafe":true,"toolAfterTypingE":"text","stayedText":true}`
- 2026-12-20 19:11 `pnpm package:win:exe`: exited 0 (3m38s) with `BUG-20261220-004` fix included (`Project Canvas Setup 0.1.0.exe` and `Project Canvas 0.1.0.exe` in `apps/desktop/release/`).
- 2026-12-20 17:25 Packaged smoke test: `apps/desktop/release/win-unpacked/Project Canvas.exe` started cleanly (`PACKAGED_START_OK=True TITLE='Project Canvas'`).
- 2026-12-20 17:10 `pnpm test`: **88 tests passed across 14 files**.
- 2026-12-20 17:10 `pnpm typecheck`: **16/16 tasks successful**.
- 2026-12-20 17:10 `pnpm build`: **9/9 tasks successful** (`overlay` 18.07 kB, `toolbar` 28.76 kB; only existing Vite large-chunk warning).
- 2026-12-20 17:11 Electron verification (`verify-round3.cjs`):
  - `MINIMAP_EXPANDED`: `found: true, distinctBuckets: 23, width: 270, height: 162` (`r3-minimap-expanded.png` shows exact Ruled lines + stroke).
  - `MINIMAP_MINIMIZED`: `canvasPresent: false, expandBtnPresent: true` (`r3-minimap-minimized.png`).
  - `AFTER_MAIN_CLOSE`: `mainWindowStillAlive: false, toolbarVisible: true, overlayVisible: true, quitTriggered: false, state: "click-through", winW: 584, winH: 44, pillW: 531, pillH: 35, pillClipped: false, scrollOverflowX: false` (all new toolbar icons confirmed).
  - `POPOVER_DRAW` & `POPOVER_COLOR`: `clippedTop: false, clippedRight: false`, all 6 brush styles + Stroke/Fill/Swap tabs confirmed (`r3-toolbar-draw.png`, `r3-toolbar-color.png`).
  - `DASHBOARD_RESTORED`: `recreated: true, visible: true, dashHeading: true`.
  - `RECLOSED_MAIN` → click `Close annotation`: `LIFECYCLE: before-quit fired`.
- 2026-12-20 16:26 (prior round) Electron visual checks (`verify-six.cjs`, `verify-six-final.cjs`): `menuBarAfterAlt: false`, `renameVal: "Core-HQ-AP-01"`, `cablePopoverOpen: true`, `hasDupCablesTab: false`, `brushMenuOk: true`, sticky resized `156×96` → `116×130`.
- Not yet done visually: native HTML5 library tile drag/drop, drag-resize shrink-to-fit visual, vertical-docked `584px` toolbar orientation.

## Project map

- `apps/desktop`: Electron main/preload + React renderer (`src/toolbar-main.tsx`, `electron/main/overlay-manager.ts`, pages).
- `packages/whiteboard`: canvas (`index.tsx`), engine (`engine.ts`), minimap (`minimap.tsx`, `minimap-utils.ts`), text layout (`text-layout.ts`), SVG trim (`image-trim.ts`), network label geometry (`network-labels.ts`), object library sizing (`object-library.ts`).
- `packages/overlay`: transparent annotation canvas with undo/redo handle.
- `packages/shared-types`: Zod schemas and `DesktopAPI` contract.
- `packages/drawing-core`: cursors, shape recognition, palette constants.
- Other packages: `project-storage`, `pdf-engine`, `media-engine`, `ui`; server in `apps/server`.
- `project-records/`: bug/update/breakage/security audit trail, index, templates.
- Commands: `pnpm dev`, `pnpm test`, `pnpm typecheck`, `pnpm build`, `pnpm package:win`.

## Decisions and gotchas

- Popover resizing is anchored to the pill: horizontal dock expands height upward for bottom edge; vertical dock expands width leftward for right edge. Renderer sends fallback IPC then exact measured size.
- Tailwind scans `packages/whiteboard/src` via `@source` in `apps/desktop/src/styles/index.css`; new arbitrary classes in whiteboard source compile into desktop CSS after build.
- Minimap transform fits union of visible content AABB and current viewport world bounds with 6px padding; click maps back to world and centers.
- Overlay toolbar is a separate small Electron window; top clipping means insufficient window bounds, not CSS overflow.
- Built-in starter SVGs use square 64×64 viewBox with transparent margins; insertion rasterizes/scans alpha and rewrites tight vector viewBox (1 source px padding), cached on element; fallback is original SVG on failure.
- Labeled built-in devices default to max 44px dimension via `computePlacedImageSize(..., withLabel=true)`; uploaded unlabeled images keep 240/64/48 rules.
- Click insertion centers in free canvas excluding open Objects popover (306px inset capped at 45% viewport width); drop uses exact world point under cursor.
- Device label local anchor uses `DEVICE_LABEL_OFFSET_Y = 13`; inline editor overlay/hit testing must apply rotation then flip consistent with canvas transform. Cable badges use `network-labels.ts` world transforms with inverse rotation/flip for hit testing.
- Connected cables store device IDs and sync endpoints to device image rectangle edges via `getElementEdgePoint`; `parseInitialElements` runs `syncConnectedCables` on load to migrate legacy scenes.
- Inline device/interface commits use a snapshot ref and clear it before state updates so Enter+blur or click-away cannot double-commit.
- Default text metrics depend on canvas `measureText`; fallback estimated width if unavailable. Fitted font size clamps 2..400.
- Inline editor visual tests should clear prototype recording hooks carefully; canvas redraw can occur before polling clears logs, so query accumulated records rather than wiping after commit.

## Session log

- 2026-12-20: Implemented and committed minimap/popover/Redo baseline (`a952809`); tests, typecheck, build passed.
- 2026-12-20 14:49: Created persistent memory map and `project-records/` workflow.
- 2026-12-20 15:16: Implemented SVG trim, centered insertion, drag/drop; 69 tests/11 files.
- 2026-12-20: Implemented transparent auto-growing text editor and fitted-font resize; added `text-layout.ts` tests.
- 2026-12-20 15:43–15:52: Implemented compact 44px device sizing, inline device/interface editing, edge-attached cables; fixed two test expectations; formatted code; 85 tests/14 files, typecheck 16/16, build 9/9 passed.
- 2026-12-20: Isolated Electron visual harness passed device sizing, inline rename from image and label, device drag, edge endpoint geometry, interface badge edit/layer rename, and text editor background/growth checks (`v01`–`v08`). Created `BUG-20261220-002` and `UPD-20261220-004`, updated `BUG-20261220-001`/`UPD-20261220-003` and `INDEX.md`.
- 2026-12-20 15:52: Updated memory map, records, and final verification notes.
