# Testing Guide

This file covers the Day 7 template backend work and the SpareLab storefront-style UI pass. Nothing in this repo has been committed or pushed.

## 1. Automated verification

Run from the repo root:

```bash
pnpm lint
pnpm typecheck
pnpm test
pnpm build:web
pnpm build:api
```

Observed results:

- `pnpm lint` passes. ESLint currently reports non-blocking `no-unused-vars` warnings for TypeScript interface members in the web app.
- `pnpm typecheck` passes for `@sparelab/api` and `@sparelab/web`.
- `pnpm test` passes: web 11 suites / 76 tests, API 7 suites / 62 tests.
- `pnpm build:web` and `pnpm build:api` pass.
- Jest prints `ts-jest` deprecation warnings; these are informational.

Useful individual commands:

```bash
pnpm --filter @sparelab/web exec jest --runInBand
pnpm --filter @sparelab/api test
pnpm --filter @sparelab/web typecheck
pnpm --filter @sparelab/api typecheck
```

## 2. Start the app locally

Prerequisites: Docker, Node.js, pnpm 11+.

```bash
pnpm install
docker compose up -d postgres
pnpm --filter @sparelab/api prisma:generate
pnpm --filter @sparelab/api exec prisma migrate deploy
```

Terminal 1 — API on `http://localhost:3001`:

```bash
pnpm dev:api
```

Terminal 2 — Web on `http://localhost:3000`:

```bash
pnpm dev:web
```

The API seeds the five built-in automotive templates on startup via `AutomotiveTemplateSeedService.onModuleInit()`. If the API starts before Postgres is ready, restart it after the Postgres healthcheck passes.

Environment values are in `apps/web/.env.local` and `apps/api/.env`; examples are `apps/web/.env.example` and `apps/api/.env.example`.

- `NEXT_PUBLIC_API_URL=http://localhost:3001/api`
- `PORT=3001`
- `API_PREFIX=/api`
- `CORS_ORIGIN=http://localhost:3000`

## 3. API smoke checks

```bash
curl http://localhost:3001/api/health
curl 'http://localhost:3001/api/templates?limit=10'
curl 'http://localhost:3001/api/documents?limit=10'
curl http://localhost:3001/api/templates/sample-data/tax_invoice
```

Also open `http://localhost:3001/docs` and confirm the Swagger UI loads.

Expected:

- Health reports `database.status` without a frontend crash when the database is unavailable.
- The templates list includes the seeded automotive templates.
- `sample-data/:documentType` returns data usable by the live preview.

## 4. Browser checks

Open `http://localhost:3000`.

### App shell

- The left icon rail uses SpareLab green and shows the active route.
- The glass navbar has working links and a working mobile menu at 375px width.
- No horizontal page scroll at 375px, 768px, or 1440px.

### Dashboard `/`

- The sage/green gradient background, rounded cards, and KPI tiles render.
- Document and template totals show real API values, or `—` when the API is unavailable.
- The health badge does not throw when the API or database is down.

### Templates `/templates`

- Search, document type, and status filters work.
- **Clear filters** resets all three controls.
- Cards use a single vertical stack: name/status at top, description, then type/version/date and Open template action.
- Long template names and descriptions are clamped without pushing the status badge or footer out of the card.
- Version history scrolls horizontally instead of overflowing the card.

### New template `/templates/new`

- Submitting an invalid form shows the error banner.
- Cancel returns to `/templates`.
- Creating a template opens its detail or editor page.

### Template detail `/templates/:id`

- The publish dialog opens, closes on Escape, closes on backdrop click, and disables actions while submitting.
- Version history is readable on mobile.
- Preview and PDF actions work without passing a stale template name.

### Editor `/templates/:id/editor`

- Selecting a block highlights it and opens its properties.
- Selecting a section updates both the block and section selection.
- Hover actions (duplicate/delete) are always reachable.
- Click-to-add section in the block library creates a new section.
- Dragging blocks/sections past a small threshold reorders them; a drag overlay appears.
- Page settings opens from the toolbar and shows in the properties panel.
- On small screens the editor stacks vertically; on desktop it is a three-panel layout.
- Preview uses sample data and shows inline values such as `GSTIN: 27AABCU9603R1ZM` instead of raw `{{seller.gstin}}`.
- Nested table collections such as `{{seller.items}}` render rows.
- PDF export shows a named error banner if generation fails, and the filename is derived from the template name.
- A render error shows a preview error boundary with **Try again** instead of crashing the page.

### Documents `/documents`

- The page lists documents from `GET /api/documents` with loading, empty, and error states.

### Settings `/settings`

- The configured `NEXT_PUBLIC_API_URL` is shown, defaulting to `http://localhost:3001/api`.

## 5. Renderer regression checks

The automated suite covers these, but they are also worth checking in the UI:

- Inline bindings in text content are resolved, e.g. `Bill to: {{customerName}}` becomes `Bill to: Acme Traders`.
- Direct bindings like `{{customerName}}` still render.
- Missing bindings render nothing.
- Hidden sections are filtered out of the paginated preview.
- Server-side HTML rendering resolves the same inline bindings as the React renderer.
- HTML in text content is escaped in server-rendered output.

## 6. Known non-issues

- `ts-jest` emits deprecation warnings about `globals` and `isolatedModules`.
- ESLint emits `MODULE_TYPELESS_PACKAGE_JSON` warnings for `eslint.config.js` files.
- Web lint warnings from `no-unused-vars` are from TypeScript interfaces and prop signatures; typecheck and build are clean.
