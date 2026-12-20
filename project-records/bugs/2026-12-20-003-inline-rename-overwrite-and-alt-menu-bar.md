# BUG-20261220-003 — Inline Device Name Overwrite and Alt Duplicate Menu Bar

- **ID:** BUG-20261220-003
- **Type:** bug
- **Date:** 2026-12-20
- **Last updated:** 2026-12-20
- **Severity:** medium
- **Status:** verified

## Summary

Two UI bugs affected daily editing in the desktop app:

1. **Inline device/interface rename accepted only 1–2 characters:** In `packages/whiteboard/src/index.tsx`, the `useEffect` focusing and calling `el.select()` depended on the full `inlineLabelEdit` object. Every keystroke created a new object, re-selected the entire value, and caused the next typed character to overwrite prior input.
2. **Pressing `Alt` opened a duplicate native Electron menu bar:** `apps/desktop/electron/main/index.ts` configured `autoHideMenuBar: true` without removing the default application menu bar, causing Windows Electron to display a second menu bar beneath the custom `36px` header when `Alt` was pressed.

## Fix

- Scoped the inline label focus/select effect dependency in `packages/whiteboard/src/index.tsx` to `inlineEditKey` (`kind:id:field`) so `select()` runs only once when editing opens.
- Called `Menu.setApplicationMenu(null)` in `app.whenReady()`, set `autoHideMenuBar: false`, and called `win.setMenuBarVisibility(false); win.removeMenu()` on `mainWindow` in `apps/desktop/electron/main/index.ts`.

## Affected Files

- `packages/whiteboard/src/index.tsx`
- `apps/desktop/electron/main/index.ts`

## Verification

- `pnpm test`: 88/88 passed (14 files).
- `pnpm typecheck`: 16/16 tasks passed.
- `pnpm build`: 9/9 tasks passed.
- Electron check (`verify-six-final.cjs`):
  - `menuBarAfterAlt: false` after dispatching `Alt` keyDown/keyUp.
  - `openedInline: true`, character-by-character typing produced `renameVal: "Core-HQ-AP-01"` cleanly.
