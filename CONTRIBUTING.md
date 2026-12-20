# Contributing to Project Canvas

Thank you for your interest in contributing to **Project Canvas**!

## Prerequisites

- **Node.js** `>= 22.0.0`
- **pnpm** `>= 9.0.0` (repo uses `pnpm@10.34.10`)

## Development Setup

```bash
git clone https://github.com/keshabakumar/project-canvas.git
cd project-canvas
pnpm install
pnpm dev
```

## Before Opening a Pull Request

Run the full verification suite:

```bash
pnpm test
pnpm typecheck
pnpm build
```

Useful scripts:

- `pnpm format` — format TypeScript, TSX, CSS, JSON, and Markdown files with Prettier
- `pnpm package:win` — build unpacked Windows app (`apps/desktop/release/win-unpacked`)
- `pnpm package:win:exe` — build Windows NSIS Setup installer and portable `.exe`

## Guidelines

- Keep changes focused and follow the existing monorepo conventions (`apps/*`, `packages/*`).
- Add or update Vitest unit tests for pure logic changes.
- Do not commit secrets, tokens, build artifacts (`dist/`, `release/`), or local data files (`*.pcanvas`, `*.sqlite`).
- For bug fixes or behavior updates, add a note under `project-records/` and register it in `project-records/INDEX.md`.
- See [SECURITY.md](./SECURITY.md) for security reporting and sandboxing rules.

## License

By contributing, you agree that your contributions will be licensed under the [MIT License](./LICENSE).
