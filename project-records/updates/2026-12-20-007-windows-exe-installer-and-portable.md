# UPD-20261220-007 — Windows NSIS installer and portable `.exe` packaging

- **Type:** Update
- **Date:** 2026-12-20
- **Status:** verified
- **Severity:** info
- **Commit / Base:** Uncommitted on top of `a952809`

## Summary

- Updated `apps/desktop/electron-builder.yml` with NSIS installer settings (`oneClick: false`, `perMachine: false`, `allowToChangeInstallationDirectory: true`, `createDesktopShortcut: true`, `createStartMenuShortcut: true`) so the app installs on Windows PCs without administrator rights.
- Added `package:win:exe` script in root `package.json` and `apps/desktop/package.json` (`pnpm run build && electron-builder --win`) alongside the existing unpacked `package:win` (`--dir`) script.
- Built both Windows x64 executables into `apps/desktop/release/`:
  - `Project Canvas Setup 0.1.0.exe` (109.74 MB — NSIS installer)
  - `Project Canvas 0.1.0.exe` (96.03 MB — portable standalone `.exe`)

## Affected files

- `apps/desktop/electron-builder.yml`
- `apps/desktop/package.json`
- `package.json`

## Verification

- `pnpm package:win:exe`: exited 0 in 3m42s; built `Project Canvas Setup 0.1.0.exe` (109.74 MB) and `Project Canvas 0.1.0.exe` (96.03 MB) plus `Project Canvas Setup 0.1.0.exe.blockmap`.
- Packaged smoke check: `apps/desktop/release/win-unpacked/Project Canvas.exe` launched cleanly (`PACKAGED_START_OK=True TITLE='Project Canvas'`).

## Follow-up

- Optional: add a custom `.ico` app icon (currently uses the default Electron icon) and configure code signing to avoid Windows SmartScreen "Unknown publisher" warnings on other machines.
- Note: `.exe` artifacts are Windows x64 builds; macOS (`.dmg`) and Linux (`.AppImage`/`.deb`) require building on those platforms (or CI runners).
