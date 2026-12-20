# Project Agent Instructions

## Persistent memory protocol (mandatory)

This repository uses `MEMORY_MAP.md` as durable working memory across sessions. `opencode.json` loads it automatically.

At session start:

1. Read `MEMORY_MAP.md`, starting with **Current resume point**.
2. If the user gives a new instruction, follow it and use the memory map for context.
3. If the user gives no new instruction, continue the recorded next action instead of starting over.
4. Never ask the user to repeat context that is already recorded.

After every task, file change, verification run, or significant decision:

1. Update `MEMORY_MAP.md` before the final response.
2. Refresh `Last updated`, **Current resume point**, task status, decisions/gotchas, changed files, verification, blockers, and next best action.
3. Record commands actually run and outcomes; mark planned or unverified work clearly.
4. Replace stale entries instead of duplicating them; keep completed history brief.
5. Never store secrets, credentials, tokens, or sensitive personal data.

## Project records (mandatory)

`project-records/` is the audit trail for bugs, updates, breakages/regressions, and security or vulnerability findings.

- After any task that fixes a bug, changes behavior or dependencies, introduces or fixes a regression, or touches security, create or update a record in the matching category folder.
- Use the templates in `project-records/templates/`, follow the naming rules in `project-records/README.md`, and register every record in `project-records/INDEX.md`.
- Record affected versions/commits, files, verification, and follow-up. Keep security exploit details private and reference the private advisory.
- Never delete historical records; close them instead.

## Project conventions

- pnpm + Turborepo monorepo.
- Desktop Electron + React app: `apps/desktop`; shared UI/engine code in `packages/*`.
- Preserve unrelated user changes and existing code style.
- For code changes, run `pnpm typecheck`, `pnpm test`, and `pnpm build` (or the relevant subset, and note what was not run).
- Add or adjust tests for pure logic changes where practical.
