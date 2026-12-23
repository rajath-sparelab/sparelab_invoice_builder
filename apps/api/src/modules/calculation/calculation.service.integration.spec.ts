import { Test, TestingModule } from '@nestjs/testing';
import {
  BadRequestException,
  ConflictException,
  NotFoundException,
} from '@nestjs/common';
import { CalculationService } from './calculation.service';
import { CalculationModule } from './calculation.module';
import { PrismaService } from '../../infrastructure/database/prisma.service';
import {
  CalculateDocumentDto,
  IssueDocumentDto,
} from './dto';
import type { FinancialDocumentInput } from '@sparelab/contracts';

function uniqueName(prefix: string) {
  return `${prefix} ${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

async function createPublishedTemplateVersion(
  prisma: PrismaService,
  documentType = 'TAX_INVOICE',
) {
  const template = await prisma.documentTemplate.create({
    data: {
      name: uniqueName('Doc Template'),
      documentType,
      status: 'PUBLISHED',
    },
  });
  const version = await prisma.documentTemplateVersion.create({
    data: {
      templateId: template.id,
      versionNumber: 1,
      schemaVersion: '1.0.0',
      configuration: {} as any,
      status: 'PUBLISHED',
    },
  });
  await prisma.documentTemplate.update({
    where: { id: template.id },
    data: { currentVersionId: version.id },
  });
  return { template, version };
}

const baseInput: FinancialDocumentInput = {
  documentType: 'TAX_INVOICE',
  currency: 'INR',
  issueDate: '2026-11-26',
  financialYear: '26-27',
  supplier: {
    name: 'SpareLab Auto Parts Pvt. Ltd.',
    address: '123 Industrial Area, MIDC, Andheri East, Mumbai, Maharashtra 400093',
    gstin: '27AABCU9603R1ZM',
    state: 'Karnataka',
    stateCode: '29',
  },
  buyer: {
    name: 'Acme Motors Pvt. Ltd.',
    address: '456 Market Street, Bengaluru, Karnataka 560001',
    gstin: '29ABCDE1234F1Z5',
    state: 'Karnataka',
    stateCode: '29',
  },
  billingAddress: '456 Market Street, Bengaluru, Karnataka 560001',
  shippingAddress: '456 Market Street, Bengaluru, Karnataka 560001',
  placeOfSupply: { state: 'Karnataka', stateCode: '29' },
  items: [
    {
      itemId: 'item-1',
      partNumber: 'SLB-FIL-001',
      description: 'Oil Filter',
      hsnSac: '842123',
      quantity: 2,
      unit: 'Nos',
      unitPrice: 450,
      discountType: 'PERCENTAGE',
      discountValue: 0,
      gstRate: 18,
      pricingBasis: 'TAX_EXCLUSIVE',
      taxTreatment: 'STANDARD',
      reverseCharge: false,
    },
  ],
  additionalCharges: [],
  roundingAdjustment: 0,
};

describe('CalculationService (integration)', () => {
  let service: CalculationService;
  let prisma: PrismaService;
  let module: TestingModule;

  beforeAll(async () => {
    module = await Test.createTestingModule({
      imports: [CalculationModule],
    }).compile();
    service = module.get(CalculationService);
    prisma = module.get(PrismaService);
  });

  afterAll(async () => {
    await prisma.documentAuditEvent.deleteMany({});
    await prisma.documentNumberingConfig.deleteMany({});
    await prisma.financialYearSequence.deleteMany({});
    await prisma.generatedDocument.deleteMany({});
    await prisma.documentTemplateVersion.deleteMany({});
    await prisma.documentTemplate.deleteMany({});
    await module.close();
  });

  it('calculates financial values without allocating a document number', async () => {
    const { version } = await createPublishedTemplateVersion(prisma);

    const result = await service.calculate({
      templateVersionId: version.id,
      documentType: 'TAX_INVOICE',
      data: baseInput as any,
    });

    expect(result.data.grandTotal).toBe(1062);
    expect(result.data.cgst).toBe(81);
    expect(result.data.sgst).toBe(81);
    expect(result.data.igst).toBe(0);
    expect(result.data.documentNumber).toBeUndefined();
    expect(result.data.amountInWords).toContain('Rupees');
  });

  it('rejects invalid financial document input', async () => {
    const { version } = await createPublishedTemplateVersion(prisma);

    await expect(
      service.calculate({
        templateVersionId: version.id,
        documentType: 'TAX_INVOICE',
        data: { ...baseInput, items: [] },
      }),
    ).rejects.toThrow(BadRequestException);
  });

  it('issues a document and allocates an official number', async () => {
    const { version } = await createPublishedTemplateVersion(prisma);

    const document = await prisma.generatedDocument.create({
      data: {
        templateId: version.templateId,
        templateVersionId: version.id,
        documentType: 'TAX_INVOICE',
        data: baseInput as any,
        status: 'GENERATED',
      },
    });

    const issued = await service.issue({
      documentId: document.id,
      createdBy: 'user-1',
    });

    expect(issued.data.documentNumber).toMatch(/^INV\/26-27\/\d{4}$/);
    expect(issued.data.status).toBe('ISSUED');
    expect(issued.data.issuedAt).toBeDefined();

    const persisted = (await prisma.generatedDocument.findUnique({
      where: { id: document.id },
    })) as any;
    expect(persisted.status).toBe('ISSUED');
    expect(persisted.documentNumber).toBe(issued.data.documentNumber);
    expect(persisted.calculatedSnapshot).toBeDefined();
  });

  it('rejects issuing an already issued document', async () => {
    const { version } = await createPublishedTemplateVersion(prisma);

    const document = await prisma.generatedDocument.create({
      data: {
        templateId: version.templateId,
        templateVersionId: version.id,
        documentType: 'TAX_INVOICE',
        data: baseInput as any,
        status: 'ISSUED',
        documentNumber: 'INV/26-27/0001',
      },
    });

    await expect(
      service.issue({ documentId: document.id }),
    ).rejects.toThrow(ConflictException);
  });

  it('throws 404 for a missing document on issue', async () => {
    await expect(
      service.issue({
        documentId: '00000000-0000-0000-0000-000000000000',
      }),
    ).rejects.toThrow(NotFoundException);
  });

  it('allocates unique numbers under concurrent issuance', async () => {
    const { version } = await createPublishedTemplateVersion(prisma);

    const docs = await Promise.all(
      [1, 2, 3].map(() =>
        prisma.generatedDocument.create({
          data: {
            templateId: version.templateId,
            templateVersionId: version.id,
            documentType: 'TAX_INVOICE',
            data: baseInput as any,
            status: 'GENERATED',
          },
        }),
      ),
    );

    const issued = await Promise.all(
      docs.map((d) => service.issue({ documentId: d.id })),
    );

    const numbers = issued.map((i) => i.data.documentNumber);
    expect(new Set(numbers).size).toBe(3);
  });

  it('recalculates a draft without changing issuance state', async () => {
    const { version } = await createPublishedTemplateVersion(prisma);

    const document = await prisma.generatedDocument.create({
      data: {
        templateId: version.templateId,
        templateVersionId: version.id,
        documentType: 'TAX_INVOICE',
        data: baseInput as any,
        status: 'GENERATED',
      },
    });

    const result = await service.recalculateDraft(document.id);
    expect(result.data.grandTotal).toBe(1062);

    const persisted = await prisma.generatedDocument.findUnique({
      where: { id: document.id },
    }) as any;
    expect(persisted.status).toBe('GENERATED');
    expect(persisted.documentNumber).toBeNull();
  });
});
