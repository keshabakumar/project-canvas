# Data Model & Storage

## Native Project Archive (`.pcanvas`)

Portable ZIP-based container (`fflate`) stored locally:

```text
my-project.pcanvas
├── manifest.json
├── project.json
├── pages/
│   ├── page-001.json
│   └── page-002.json
├── assets/
│   ├── images/
│   ├── icons/
│   └── attachments/
├── thumbnails/
└── metadata/
    └── history.json
```

### Crash Safety

- Maintain a separate autosave journal / recovery snapshot outside the archive being saved (`autosave-manager.ts`).
- Write updates via temp file + atomic rename so a crash during save never destroys the last valid project file.
- Persist page documents periodically rather than writing individual pointer events.
- Legacy JSON `.pcanvas` files remain readable via fallback decoding in `packages/project-storage`.

## SQLite Metadata Tables

Large binary assets live on disk or inside `.pcanvas`; SQLite holds metadata, indexes, and references only.

| Table | Key Fields / Purpose |
| --- | --- |
| `projects` | `id`, `name`, `path`, `created_at`, `updated_at` |
| `pages` | `id`, `project_id`, `name`, `order_index` |
| `layers` | `id`, `page_id`, `name`, `visible`, `locked` |
| `assets` | `id`, `project_id`, `file_path`, `mime_type` |
| `recordings` | `id`, `project_id`, `file_path`, `duration` |
| `pdf_documents` | `id`, `project_id`, `source_path` |
| `annotations` | `id`, `document_id`, `page_number`, `data` |
| `templates` | `id`, `name`, `category`, `data` |
| `settings` | `key`, `value` |
| `recent_projects` | `project_id`, `last_opened_at` |

*Engine note:* Project Canvas uses Node.js built-in **`node:sqlite`** in WAL mode — zero native ABI rebuilds across Electron versions or operating systems.

## Whiteboard Element Model

Elements stored in `packages/whiteboard/src/engine.ts` (`CanvasElement`) support:

- **Types:** `pen`, `marker`, `line`, `arrow`, `rect`, `round-rect` *(legacy)*, `ellipse`, `diamond` *(legacy)*, `text`, `sticky`, `image`, `polygon` (from Auto-Shape recognition)
- **Transform:** `x`, `y`, `w`, `h`, `rotation` (degrees, with `Shift` `15°` snapping)
- **Shape geometry:** `borderRadius` (`0–64px` for rectangles, clamped on SVG export)
- **Style:** `stroke` (hex or `"transparent"`), `fill` (hex or `"transparent"`), `strokeWidth`, `opacity` (`0–1`)
- **Organization:** `layerId` / ordering, `locked`, `hidden`, `points`, `text`, `dataUrl`
