# UPD-20261220-008 — `Shift+O` shortcut for Objects Library

- **Type:** Update
- **Date:** 2026-12-20
- **Status:** verified
- **Severity:** info
- **Commit / Base:** Uncommitted on top of `a952809`

## Summary

Added **`Shift+O`** as the keyboard shortcut to toggle the **Objects Library** across the application and documentation:
- **Whiteboard** (`packages/whiteboard/src/index.tsx`): `Shift+O` toggles `objectsOpen` (closing any other open menu/popover); updated button tooltip and added a `Shift+O` badge in the popover header.
- **Floating Annotation Toolbar** (`apps/desktop/src/toolbar-main.tsx`): `Shift+O` toggles the `"objects"` popover (when not in an input/textarea); `Esc` closes any open toolbar popover; updated tooltip and added `Shift+O` badge in the popover header. Refactored `togglePopover` so it does not invoke IPC inside a React state updater.
- **Settings** (`apps/desktop/src/pages/ModuleWorkspacePages.tsx`): listed `Shift+O — Toggle Objects Library (Whiteboard & Annotation)` under Shortcuts.
- **Screen Annotation Page** (`apps/desktop/src/pages/ScreenAnnotationPage.tsx`): added `Shift+O — Objects library` hint alongside the overlay shortcuts.
- **README** (`README.md`): updated the Whiteboard Tools shortcut row with `W` (Cable/Wireless) and `Shift+O` (Objects Library).

## Affected files

- `packages/whiteboard/src/index.tsx`
- `apps/desktop/src/toolbar-main.tsx`
- `apps/desktop/src/pages/ModuleWorkspacePages.tsx`
- `apps/desktop/src/pages/ScreenAnnotationPage.tsx`
- `README.md`

## Verification

- `pnpm test`: 14/14 files, 88/88 tests passed.
- `pnpm typecheck`: 16/16 tasks passed.
- `pnpm build`: 9/9 tasks passed.
- Electron check (`verify-shift-o.cjs`):
  - `WB_SHORTCUT`: `{"wbOpen":true,"wbBadge":true,"wbClosed":true}`
  - `SETTINGS_HAS_SHIFT_O`: `true`
  - `TB_SHORTCUT`: `{"tbOpen":true,"tbBadge":true,"tbEscClosed":true}`
- `pnpm package:win:exe`: exited 0 (3m52s). Rebuilt `apps/desktop/release/Project Canvas Setup 0.1.0.exe` (109.74 MB) and `apps/desktop/release/Project Canvas 0.1.0.exe` (96.03 MB) with `Shift+O` included.
