# UPD-20261220-010 — Combined duplicate cursor buttons in floating annotation toolbar

- **Type:** Update
- **Date:** 2026-12-20
- **Severity:** info
- **Status:** verified
- **Commit / Base:** Committed and pushed as `2488e70` on top of `66e3aba`

## Summary

Merged the two adjacent cursor (`MousePointer2`) buttons in the floating annotation toolbar into a single **Cursor & Select** button:
- Removed the separate standalone `Desktop cursor mode` button and divider from the pill.
- Updated the single Cursor & Select button (`aria-label="Cursor and select tools"`) to highlight for Desktop click-through, Move/Select, Box Select, Circle Select, Hand Pan, or open popover, and to reflect the active mode icon (defaulting to `MousePointer2`).
- Placed the **Desktop cursor** toggle (`ON` / `OFF`, `Ctrl+Shift+X` / `Esc`) at the top of the combined **Cursor & Select** popover above the `Move`, `Box`, `Circle`, and `Hand` grid.
- Tightened `TOOLBAR_LENGTH_SINGLE` (`584` → `548`) and `TOOLBAR_LENGTH_MULTI` (`614` → `578`) and updated `select` popover fallback dimensions (`188×142`).

## Affected files

- `apps/desktop/src/toolbar-main.tsx`
- `apps/desktop/electron/main/overlay-manager.ts`

## Verification

- `pnpm typecheck`: 16/16 tasks passed.
- `pnpm build`: 9/9 tasks passed.
- Electron check (`verify-single-cursor.cjs`):
  - `PILL_INFO`: `winW: 548, pillW: 496, pillClipped: false, cursorBtnCount: 1`.
  - `POPOVER_INFO`: `open: true, clippedTop: false, hasDesktopCursor: true, hasMove: true, hasBox: true, hasCircle: true` (`Hand` displayed in 2×2 grid in screenshot `r4-single-cursor-popover.png`).
  - `AFTER_DESKTOP_CLICK`: `click-through`.

## Follow-up

- [x] Rebuilt Windows NSIS installer and portable EXE.
- [x] Push commit `2488e70` to `origin/main`.

## Packaging notes

- `pnpm package:win:exe` completed successfully at 20:23 on 2026-12-20.
- Installer: `apps/desktop/release/Project Canvas Setup 0.1.0.exe` (109.75 MB).
- Portable: `apps/desktop/release/Project Canvas 0.1.0.exe` (96.03 MB).
- A subsequent `pnpm dev` watcher can exit with `EBUSY` while packaging has replaced `release/win-unpacked`; stop/restart dev after packaging.
