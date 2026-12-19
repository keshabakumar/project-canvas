# Data Model & Storage

## Native Project Archive (`.pcanvas`)

ZIP-based container stored locally:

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

- Maintain a separate autosave journal / recovery snapshot outside the archive being saved.
- Write updates via temp file + atomic rename so a crash during save never destroys the last valid project file.
- Persist page documents periodically rather than writing individual pointer events.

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

*Engine note:* `better-sqlite3` requires native ABI rebuilds per Electron version and target platform. Verify compatibility before locking the dependency.

## Shared Object Contracts

```ts
type DrawingObject = {
  id: string;
  type:
    | "freehand"
    | "rectangle"
    | "ellipse"
    | "line"
    | "arrow"
    | "text"
    | "image"
    | "network-device";
  position: { x: number; y: number };
  rotation: number;
  style: {
    stroke: string;
    fill?: string;
    strokeWidth: number;
    opacity: number;
  };
  layerId: string;
  metadata?: Record<string, unknown>;
};

type NetworkDeviceMetadata = {
  vendor?: string;
  model?: string;
  hostname?: string;
  deviceType: string;
  interfaces?: Array<{
    name: string;
    ipAddress?: string;
    vlan?: number;
    description?: string;
  }>;
};
```
