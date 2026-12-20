# UPD-20261220-001 — Persistent memory and project records

- **Type:** Update
- **Status:** completed
- **Severity:** info
- **Date:** 2026-12-20
- **Last updated:** 2026-12-20
- **Affected area:** Repository workflow and documentation
- **Version/commit:** Uncommitted memory-system files
- **Related records:** None

## Summary

Added a cross-session memory map and a durable project-records workflow so future work resumes from the last known state and all bugs, updates, breakages, and security findings have a consistent audit trail.

## Changes

- Added `MEMORY_MAP.md` with the current resume point, completed tasks, verification, project map, and decisions.
- Added `AGENTS.md` with the mandatory memory and records maintenance protocol.
- Added `opencode.json` so OpenCode automatically loads `MEMORY_MAP.md` in every session.
- Added `project-records/` with an index, category folders, and templates.

## Compatibility and migration

No runtime behavior changes. The memory files are currently untracked; commit them so other sessions and contributors receive the same workflow.

## Files changed

- `AGENTS.md`
- `MEMORY_MAP.md`
- `opencode.json`
- `project-records/README.md`
- `project-records/INDEX.md`
- `project-records/{bugs,updates,breakages,security}/README.md`
- `project-records/templates/{bug,update,breakage,vulnerability}.md`

## Verification

- [x] `pnpm test` — 63 tests passed
- [x] `pnpm typecheck` — 16/16 tasks successful
- [x] `opencode.json` parses as valid JSON
- [x] Memory-system files pass Prettier formatting

## Follow-up

Commit the untracked workflow files when approved. Use this records system for subsequent changes.
