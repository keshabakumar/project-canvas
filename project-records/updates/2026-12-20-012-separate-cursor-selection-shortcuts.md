# UPD-20261220-012 — Separate cursor, Move, Circle, and Rectangle controls

- **Type:** Update
- **Date:** 2026-12-20
- **Severity:** info
- **Status:** implemented

## Summary

- Removed the experimental Windows mouse gesture detector and OS mouse polling.
- Restored separate Desktop Cursor and selection controls in the annotation toolbar.
- Assigned Desktop Cursor to `V`.
- Assigned Move / Select to `M`.
- Assigned Circle Select to `C`.
- Assigned Rectangle / Box Select to `Q`.
- Kept Hand Pan on `H`.

## Files changed

- `apps/desktop/src/lib/annotation-shortcuts.ts`
- `apps/desktop/src/toolbar-main.tsx`
- `apps/desktop/src/overlay-main.tsx`
- `apps/desktop/electron/main/index.ts`
- `apps/desktop/electron/main/ipc.ts`
- `apps/desktop/electron/main/overlay-manager.ts`
- `apps/desktop/electron/preload/index.ts`
- `packages/shared-types/src/index.ts`
- `packages/overlay/src/index.tsx`

## Verification

- [x] `pnpm test`: 89/89 tests passed
- [x] Desktop and shared-types typechecks passed
- [x] `pnpm build`: 9/9 tasks passed
