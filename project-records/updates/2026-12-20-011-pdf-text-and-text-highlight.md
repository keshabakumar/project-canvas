# UPD-20261220-011 — PDF text, text highlight, and desktop cursor update

- **Type:** Update
- **Date:** 2026-12-20
- **Severity:** info
- **Status:** implemented; visual verification pending
- **Affected area:** Annotation toolbar and PDF workspace

## Summary

- Removed the Desktop cursor ON/OFF row and Ctrl+Shift+X toggle so desktop cursor passthrough is always enabled at annotation startup.
- Kept the combined Cursor & Select popover for Move, Box, Circle, and Hand modes.
- Added PDF text placement with selectable text size and text input.
- Split PDF highlighting into normal freeform highlighting and text-only rectangular highlighting.
- Added PDF text extraction bounds and word-level rectangular highlights that export through pdf-lib.

## Files changed

- `apps/desktop/src/toolbar-main.tsx`
- `apps/desktop/electron/main/index.ts`
- `apps/desktop/src/pages/ScreenAnnotationPage.tsx`
- `apps/desktop/src/pages/ModuleWorkspacePages.tsx`
- `apps/desktop/src/pages/PdfWorkspacePage.tsx`
- `packages/pdf-engine/src/index.ts`
- `packages/pdf-engine/src/index.test.ts`

## Verification

- [x] `pnpm test`: 89/89 tests passed across 14 files.
- [x] `pnpm typecheck`: 16/16 tasks passed.
- [x] `pnpm build`: 9/9 tasks passed.
- [x] Focused PDF engine tests: 3/3 passed.
- [ ] Electron visual check for PDF text and text-highlight controls (dev server was unavailable on port 5173; packaged EXE startup verified).

## Follow-up

- [x] Rebuilt Windows NSIS and portable EXEs.
- [ ] Complete live PDF UI visual verification when the dev server is available.
