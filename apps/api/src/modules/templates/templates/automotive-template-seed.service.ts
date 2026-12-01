import {
  Injectable,
  Logger,
  OnModuleInit,
} from '@nestjs/common';
import { validateTemplateConfiguration } from '@sparelab/contracts';
import { PrismaService } from '../../../infrastructure/database/prisma.service';
import {
  AUTOMOTIVE_TEMPLATES,
  type AutomotiveTemplate,
} from './templates.registry';

const ENTITY_TEMPLATE = 'DocumentTemplate';
const ENTITY_VERSION = 'DocumentTemplateVersion';

/**
 * Seeds the five built-in automotive document templates into the database on
 * module initialisation.
 *
 * Seeding is idempotent: templates are identified by their fixed deterministic
 * UUIDs. On each startup:
 *   - If a template does not exist, it is created (DRAFT) with version 1 and
 *     then published.
 *   - If it already exists, its latest draft version is updated to the seeded
 *     configuration and published, so the seeded configuration stays authoritative.
 *
 * No separate template database or duplicate models are introduced — the
 * existing DocumentTemplate / DocumentTemplateVersion tables are reused.
 */
@Injectable()
export class AutomotiveTemplateSeedService implements OnModuleInit {
  private readonly logger = new Logger(AutomotiveTemplateSeedService.name);

  constructor(private readonly prisma: PrismaService) {}

  async onModuleInit() {
    for (const template of AUTOMOTIVE_TEMPLATES) {
      try {
        await this.upsertTemplate(template);
        this.logger.log(
          `Seeded template "${template.name}" (${template.documentType})`,
        );
      } catch (error) {
        // Never block application startup on seed failures; log and continue.
        this.logger.error(
          `Failed to seed template "${template.name}": ${(error as Error).message}`,
          (error as Error).stack,
        );
      }
    }
  }

  private async upsertTemplate(template: AutomotiveTemplate) {
    const configuration = validateTemplateConfiguration(template.configuration);

    const existing = await this.prisma.documentTemplate.findUnique({
      where: { id: template.id },
      include: { versions: { orderBy: { versionNumber: 'desc' }, take: 1 } },
    });

    if (!existing) {
      // Create the template + initial version (DRAFT), then publish it.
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
      return;
    }

    // Template exists: update its configuration via a new draft version, then publish.
    const latest = existing.versions?.[0] ?? null;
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
          status: 'PUBLISHED',
          currentVersionId: v.id,
        },
      });
      return v;
    });

    await this.publishVersion(template.id, version.id);
  }

  private async publishVersion(templateId: string, versionId: string) {
    await this.prisma.$transaction(async (tx) => {
      const updated = await tx.documentTemplateVersion.updateMany({
        where: { id: versionId, templateId, status: 'DRAFT' },
        data: { status: 'PUBLISHED' },
      });
      if (updated.count !== 1) {
        // Already published — nothing to do.
        return;
      }
      await tx.documentTemplate.update({
        where: { id: templateId },
        data: { status: 'PUBLISHED', currentVersionId: versionId },
      });
    });
  }
}
