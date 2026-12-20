# BUG-20261220-006 — Desktop Cursor lacked pan and marquee gestures

- **Type:** Bug
- **Status:** reverted; separate cursor and selection controls restored
- **Severity:** medium
- **Date reported:** 2026-12-20
- **Last updated:** 2026-12-20
- **Affected version/commit:** Working tree after `283aad2`
- **Environment:** Windows Electron desktop annotation overlay
- **Related records:** `BUG-20261220-005`, `UPD-20261220-010`

## Summary

Desktop Cursor mode could pass normal clicks through to Windows, but it did not expose left-hold-drag panning or double-left-hold-drag rectangular selection.

## Expected behavior

- Normal left-click remains desktop passthrough.
- Left-click, hold, and drag pans the annotation canvas.
- Double left-click, hold, and drag creates a rectangular marquee selection.
- Releasing the drag restores desktop passthrough.

## Root cause

Electron click-through forwards normal desktop input outside the Electron renderer and provides no built-in high-level mouse gesture event. The annotation canvas already had pan and marquee logic, but only received regular canvas pointer events.

## Fix

- Added a Windows mouse-state detector based on `user32.GetAsyncKeyState` and cursor position polling.
- Added overlay IPC mouse-gesture payloads.
- Added imperative overlay canvas pan, marquee-start/move, and finish operations.
- Normal left clicks remain unclaimed; dragging starts pan or marquee based on double-left-down detection.

## Files changed

- `apps/desktop/electron/main/windows-mouse-gesture.ts`
- `apps/desktop/electron/main/overlay-manager.ts`
- `apps/desktop/electron/preload/index.ts`
- `apps/desktop/src/overlay-main.tsx`
- `packages/shared-types/src/index.ts`
- `packages/overlay/src/index.tsx`

## Verification

- [x] `pnpm test`: 89/89 passed
- [x] Desktop typecheck passed
- [x] Overlay typecheck passed
- [x] `pnpm build`: 9/9 passed
- [x] Packaged Windows startup check
- [ ] Direct pan/marquee mouse gesture visual check; intentionally reverted per follow-up request

## Regression risk

Normal desktop cursor behavior remains passthrough; only detected left-hold-drag gestures temporarily disable passthrough. Double-left-down within 420 ms and 18 px is classified as marquee; otherwise a hold-drag is pan.
