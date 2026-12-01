import { Test, TestingModule } from '@nestjs/testing';
import { TemplatesService } from '../templates.service';
import { AutomotiveTemplateSeedService } from './automotive-template-seed.service';
import { PrismaService } from '../../../infrastructure/database/prisma.service';
import { TemplatesModule } from '../templates.module';

describe('AutomotiveTemplateSeedService', () => {
  let service: TemplatesService;
  let seed: AutomotiveTemplateSeedService;
  let prisma: PrismaService;
  let module: TestingModule;

  const SEEDED_IDS = [
    '11111111-1111-1111-1111-111111111001',
    '11111111-1111-1111-1111-111111111002',
    '11111111-1111-1111-1111-111111111003',
    '11111111-1111-1111-1111-111111111004',
    '11111111-1111-1111-1111-111111111005',
  ];

  beforeAll(async () => {
    module = await Test.createTestingModule({
      imports: [TemplatesModule],
    }).compile();
    service = module.get(TemplatesService);
    seed = module.get(AutomotiveTemplateSeedService);
    prisma = module.get(PrismaService);
  });

  afterAll(async () => {
    await prisma.documentAuditEvent.deleteMany({});
    await prisma.documentRenderJob.deleteMany({});
    await prisma.generatedDocument.deleteMany({});
    await prisma.documentTemplateVersion.deleteMany({});
    await prisma.documentTemplate.deleteMany({
      where: { id: { in: SEEDED_IDS } },
    });
    await module.close();
  });

  it('seeds all five automotive templates and publishes them', async () => {
    await seed.onModuleInit();

    const { data: templates } = await service.findAll(1, 100);
    const seeded = templates.filter((t: { id: string }) =>
      SEEDED_IDS.includes(t.id),
    );

    expect(seeded.length).toBe(5);
    for (const t of seeded) {
      const fetched = await service.findOne(t.id);
      expect(fetched.status).toBe('PUBLISHED');
      expect(fetched.currentVersionId).toBeDefined();
      expect(fetched.currentVersion?.configuration).toBeDefined();
    }
  });

  it('is idempotent - re-seeding does not duplicate templates', async () => {
    const countBefore = (await service.findAll(1, 100)).data.length;
    await seed.onModuleInit();
    const countAfter = (await service.findAll(1, 100)).data.length;
    expect(countAfter).toBe(countBefore);
  });

  it('provides sample data for each document type', async () => {
    const types = [
      'INVOICE',
      'QUOTATION',
      'PROFORMA_INVOICE',
      'PURCHASE_ORDER',
      'DELIVERY_CHALLAN',
    ];
    for (const docType of types) {
      const { data } = await service.getSampleData(docType);
      expect(data).toBeDefined();
      expect(typeof data).toBe('object');
    }
  });

  it('rejects sample data for an unknown document type', async () => {
    await expect(service.getSampleData('NOT_A_TYPE')).rejects.toThrow();
  });
});
