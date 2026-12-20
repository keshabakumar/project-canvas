# Project Records

Durable audit trail for Project Canvas. This folder records bugs, updates, breakages/regressions, and security or vulnerability findings.

## Required maintenance

Create or update a record whenever:

- a bug is found or fixed;
- behavior, schema, dependency, build, or release process changes;
- a regression, breakage, or incident occurs;
- a security issue, vulnerability, dependency advisory, or hardening change is found or addressed.

After changing a record:

1. Update its `Status` and `Last updated` fields.
2. Add or update its row in `INDEX.md`.
3. Link the record from `MEMORY_MAP.md` when it affects the current resume point.

## Categories

| Folder       | Use                                                  |
| ------------ | ---------------------------------------------------- |
| `bugs/`      | Defects and incorrect behavior                       |
| `updates/`   | Features, behavior changes, dependency/build changes |
| `breakages/` | Regressions, breakage incidents, failed releases     |
| `security/`  | Vulnerabilities, advisories, and security hardening  |
| `templates/` | Starting points for new records                      |

## Naming

Use `YYYY-MM-DD-NNN-short-slug.md` inside the category folder.

Examples:

- `bugs/2026-12-20-001-minimap-overlaps-panel.md`
- `updates/2026-12-20-002-whiteboard-overlay-baseline.md`
- `breakages/2026-12-20-001-release-installer-fails.md`
- `security/2026-12-20-001-dependency-advisory.md`

Record IDs follow the same pattern:

- `BUG-20261220-001`
- `UPD-20261220-002`
- `BRK-20261220-001`
- `SEC-20261220-001`

## Status values

`open`, `investigating`, `fixed`, `verified`, `closed`, `mitigated`, `wontfix`, `duplicate`.

## Severity values

`critical`, `high`, `medium`, `low`, `info`.

## Rules

- Never delete historical records. Close them and preserve the outcome.
- Record facts, affected versions/commits, files, and verification commands.
- Keep security-sensitive exploit details in the private advisory or a private channel, not in a public record.
- Never store credentials, tokens, secrets, or personal data.
- If a task has no record-worthy change, no record is required.
