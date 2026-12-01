# Day 7 Report — Automotive Document Templates

**Date:** 2026-11-30
**Status:** Complete — not committed or pushed
**Branch:** `main`

## Summary

Implemented Day 7: Automotive Document Templates for the SpareLab Configurable Document Builder. Five professional reusable automotive business document templates were created, all using the existing JSON configuration system, visual builder, LivePreview, Puppeteer PDF pipeline, and shared rendering engine. No new renderer, no separate template database, and no Day 8 business rules (GST calculation, auto-numbering, etc.) were introduced.

## Files created

| File | Description |
|------|-------------|
| `apps/api/src/modules/templates/templates/template-helpers.ts` | Shared helpers (`textBlock`, `tableBlock`, `section`, `headerFooter`, `labelValuePair`, `itemTableColumns`, style presets) for building template configs |
| `apps/api/src/modules/templates/templates/tax-invoice.template.ts` | Template 1 — Tax Invoice (GST compliant, CGST/SGST/IGST, HSN/SAC, bank details, declaration, signatory) |
| `apps/api/src/modules/templates/templates/quotation.template.ts` | Template 2 — Quotation (validity period, vehicle details, warranty, delivery timeline) |
| `apps/api/src/modules/templates/templates/proforma-invoice.template.ts` | Template 3 — Proforma Invoice (distinguished from tax invoice, payment instructions, bank details) |
| `apps/api/src/modules/templates/templates/purchase-order.template.ts` | Template 4 — Purchase Order (buyer/supplier info, item table, tax breakdown, authorised buyer) |
| `apps/api/src/modules/templates/templates/delivery-challan.template.ts` | Template 5 — Delivery Challan (dispatching/receiving party, transporter, vehicle reg, receiver acknowledgement) |
| `apps/api/src/modules/templates/templates/templates.registry.ts` | Registry with 5 fixed UUIDs, `findAutomotiveTemplate`, `automotiveTemplateIds` |
| `apps/api/src/modules/templates/templates/automotive-template-seed.service.ts` | OnModuleInit seed service — idempotent, creates+publishes each template |
| `apps/api/src/modules/templates/templates/automotive-template-seed.service.spec.ts` | Test for seed service (4 tests) |

## Files modified

| File | Change |
|------|--------|
| `apps/api/src/modules/templates/templates.service.ts` | Imported `AUTOMOTIVE_TEMPLATES`; added `getSampleData(documentType)` returning sample data or `NotFoundException` |
| `apps/api/src/modules/templates/templates.controller.ts` | Added `GET 'sample-data/:documentType'` route |
| `apps/api/src/modules/templates/templates.module.ts` | Added `AutomotiveTemplateSeedService` to providers |
| `packages/contracts/src/schemas/template-config.ts` | Added `borderTop`, `borderRight`, `borderBottom`, `borderLeft` to `stylePropertySchema` whitelist (bug fix — see below) |
| `apps/web/src/app/globals.css` | Switched light-mode theme tokens from pale/near-black to SpareLab green brand (`--primary: #15803d`, `--ring: #15803d`, `--border: #bbf7d0`, etc.) |

## Bug fixed

**Seed service test failure (0 templates seeded).** `validateTemplateConfiguration` rejected `borderBottom` used in all 5 templates' header divider block styles — the schema's `stylePropertySchema` whitelist only allowed `border`, `borderColor`, `borderWidth`, `borderStyle`, `borderRadius`. Added the four directional border properties to the whitelist. Both renderers (React `toStyle` and Puppeteer `blockToStyle`) already route these through their default cases, so no renderer changes were needed.

## Verification (all green)

| Check | Result |
|-------|--------|
| Seed service spec | 4/4 pass |
| Full API test suite | 62/62 pass (7 suites) |
| Contracts `pnpm build` (tsc) | clean |
| API `nest build` | clean |
| Web `next build` | clean |
| Contracts + API lint | clean |
| End-to-end HTML render | All 5 templates validate + render through shared renderer |

## How to test the workflow

Run from the repository root:

```bash
# 1. Install dependencies
pnpm install

# 2. Start PostgreSQL 16 (Docker Compose, port 5433)
docker compose up -d

# 3. Generate Prisma client and apply migrations
pnpm --filter @sparelab/api prisma:generate
pnpm --filter @sparelab/api exec prisma migrate deploy

# 4. Create env files
cp apps/api/.env.example apps/api/.env
cp apps/web/.env.example apps/web/.env.local

# 5. Start the API (terminal 1)
pnpm dev:api        # port 3001

# 6. Start the web app (terminal 2)
pnpm dev:web        # port 3000
```

Test endpoints:

| What | Request | Expected |
|------|---------|----------|
| Health | `GET http://localhost:3001/api/health` | `{ status: "up", database: { status: "up" } }` |
| List templates | `GET http://localhost:3001/api/templates` | Seeded 5 automotive templates |
| Get one | `GET http://localhost:3001/api/templates/<id>` | Template + current version |
| Sample data | `GET http://localhost:3001/api/templates/sample-data/INVOICE` | Sample JSON for Tax Invoice |
| Create template | `POST http://localhost:3001/api/templates` `{ name, documentType, configuration }` | 201 + draft version |
| Publish | `POST http://localhost:3001/api/templates/<id>/publish` `{ "versionId": "..." }` | 200, status PUBLISHED |
| Create document | `POST http://localhost:3001/api/documents` `{ templateVersionId, documentType, data }` | 201 |

Open `http://localhost:3000` for the dashboard (Documents / Templates / Settings via the navbar).

## Not yet built (planned for later phases)

Authentication/RBAC, GST calculations, auto-document numbering, drag-and-drop editor persistence wiring, Kafka async rendering, S3 storage, E2E Playwright tests.

## Git status

All changes are **uncommitted**. No commit or push was performed.
