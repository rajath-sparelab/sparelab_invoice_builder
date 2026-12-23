import {
  Injectable,
  Logger,
  OnModuleInit,
} from '@nestjs/common';
import { createHash } from 'crypto';
import { validateTemplateConfiguration } from '@sparelab/contracts';
import { PrismaService } from '../../../infrastructure/database/prisma.service';
import {
  AUTOMOTIVE_TEMPLATES,
  type AutomotiveTemplate,
} from './templates.registry';

const ENTITY_TEMPLATE = 'DocumentTemplate';
const ENTITY_VERSION = 'DocumentTemplateVersion';

function normalizeForHash(value: unknown): unknown {
  // Match JSON/Prisma storage semantics (drops undefined, preserves object key order as stored)
  return JSON.parse(JSON.stringify(value));
}

function stableHash(value: unknown): string {
  return createHash('sha256').update(stableStringify(normalizeForHash(value))).digest('hex');
}

function stableStringify(value: any): string {
  if (value === null || typeof value !== 'object') return JSON.stringify(value);
  if (Array.isArray(value)) return '[' + value.map(stableStringify).join(',') + ']';
  const keys = Object.keys(value).sort();
  return '{' + keys.map((k) => JSON.stringify(k) + ':' + stableStringify(value[k])).join(',') + '}';
}

/**
 * Seeds the five built-in automotive document templates into the database on
 * module initialisation.
 *
 * Seeding is idempotent: templates are identified by fixed deterministic UUIDs.
 * - If a template does not exist, it is created (DRAFT) with version 1 and published.
 * - If it exists, a new published version is created ONLY when the seeded
 *   configuration differs from the latest stored version configuration.
 * - User-created/custom templates are never touched (different IDs).
 * - No templates are deleted, no duplicates created, no historical snapshots mutated.
 */
@Injectable()
export class AutomotiveTemplateSeedService implements OnModuleInit {
  private readonly logger = new Logger(AutomotiveTemplateSeedService.name);

  constructor(private readonly prisma: PrismaService) {}

  async onModuleInit() {
    for (const template of AUTOMOTIVE_TEMPLATES) {
      try {
        const result = await this.upsertTemplate(template);
        this.logger.log(
          `${result} template \"${template.name}\" (${template.documentType})`,
        );
      } catch (error) {
        // Never block application startup on seed failures; log and continue.
        this.logger.error(
          `Failed to seed template \"${template.name}\": ${(error as Error).message}`,
          (error as Error).stack,
        );
      }
    }
  }

  private async upsertTemplate(template: AutomotiveTemplate): Promise<'Created' | 'Updated' | 'Unchanged'> {
    const configuration = validateTemplateConfiguration(template.configuration);
    const desiredHash = stableHash(configuration);

    const existing = await this.prisma.documentTemplate.findUnique({
      where: { id: template.id },
      include: { versions: { orderBy: { versionNumber: 'desc' }, take: 1 } },
    });

    if (!existing) {
      const version = await this.prisma.$transaction(async (tx) => {
        const created = await tx.documentTemplate.create({
          data: {
            id: template.id,
            name: template.name,
            description: template.description,
            documentType: template.documentType,
            status: 'DRAFT',
            createdBy: 'system',
          },
        });
        const v = await tx.documentTemplateVersion.create({
          data: {
            templateId: created.id,
            versionNumber: 1,
            schemaVersion: configuration.schemaVersion,
            configuration: configuration as any,
            status: 'DRAFT',
            createdBy: 'system',
          },
        });
        await tx.documentTemplate.update({
          where: { id: created.id },
          data: { currentVersionId: v.id },
        });
        return v;
      });
      await this.publishVersion(template.id, version.id);
      return 'Created';
    }

    const latest = existing.versions?.[0] ?? null;
    if (latest) {
      const existingHash = stableHash(latest.configuration);
      const metaSame =
        existing.name === template.name &&
        existing.description === template.description &&
        existing.documentType === template.documentType;
      if (existingHash === desiredHash && metaSame) {
        // Ensure currentVersionId points to latest published version if missing.
        if (existing.currentVersionId !== latest.id || existing.status !== 'PUBLISHED') {
          await this.prisma.documentTemplate.update({
            where: { id: existing.id },
            data: { currentVersionId: latest.id, status: latest.status === 'PUBLISHED' ? 'PUBLISHED' : existing.status },
          });
        }
        return 'Unchanged';
      }
    }

    const nextVersionNumber = latest ? latest.versionNumber + 1 : 1;
    const version = await this.prisma.$transaction(async (tx) => {
      const v = await tx.documentTemplateVersion.create({
        data: {
          templateId: existing.id,
          versionNumber: nextVersionNumber,
          schemaVersion: configuration.schemaVersion,
          configuration: configuration as any,
          status: 'DRAFT',
          createdBy: 'system',
        },
      });
      await tx.documentTemplate.update({
        where: { id: existing.id },
        data: {
          name: template.name,
          description: template.description,
          documentType: template.documentType,
          currentVersionId: v.id,
        },
      });
      return v;
    });

    await this.publishVersion(template.id, version.id);
    return 'Updated';
  }

  private async publishVersion(templateId: string, versionId: string) {
    await this.prisma.$transaction(async (tx) => {
      const updated = await tx.documentTemplateVersion.updateMany({
        where: { id: versionId, templateId, status: 'DRAFT' },
        data: { status: 'PUBLISHED' },
      });
      if (updated.count !== 1) {
        return;
      }
      await tx.documentTemplate.update({
        where: { id: templateId },
        data: { status: 'PUBLISHED', currentVersionId: versionId },
      });
    });
  }
}
