<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

## Data source governance (mandatory)

Every time you create, modify, or integrate any dataset, data source, API, or
data-related module in this project (including any new data source under
`src/lib/`), you **must**:

1. Register and document it immediately in `docs/Data sources.md`.
2. Keep an explicit, clean separation between:
   - **Local / regional datasets** — the ones that feed the current frontend
     (`/api/data/*`, `/api/reports/*`).
   - **Satellite / external datasets** — isolated adapters such as the ECOSTRESS
     implementation in `src/lib/nasa/` and `src/app/api/nasa/ecostress/`.
3. Keep every change in the data adapters (`src/lib/nasa/` and similar) in sync
   with its entry in `docs/Data sources.md`. If the source structure changes
   without updating `docs/Data sources.md`, the work is considered **incomplete**.
