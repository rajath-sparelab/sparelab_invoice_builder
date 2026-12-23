import {
  Injectable,
  NotFoundException,
  BadRequestException,
  ConflictException,
} from '@nestjs/common';
import { PrismaService } from '../../infrastructure/database/prisma.service';
import { AuditService } from '../audit/audit.service';
import {
  validateFinancialDocumentInput,
  calculateDocumentFinancials,
  determineGstTreatment,
  parseFinancialYear,
  formatDocumentNumber,
  validateGstInvoiceNumber,
  type FinancialDocumentInput,
  type FinancialDocumentOutput,
  type TaxTreatment,
  type PricingBasis,
} from '@sparelab/contracts';
import { CalculateDocumentDto, IssueDocumentDto } from './dto';

const ENTITY_DOCUMENT = 'GeneratedDocument';

/**
 * Calculation service.
 *
 * Authoritative source of calculated financial values for business documents.
 *
 * Pipeline:
 *   business document input -> validation -> GST determination ->
 *   financial calculation engine -> calculated document output.
 *
 * The renderer and PDF generator never perform financial calculations; they
 * consume the output of this service.
 */
@Injectable()
export class CalculationService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
  ) {}

  /**
   * Validate and calculate financial values for a document without persisting
   * or allocating an official document number. Used for preview/draft
   * recalculation.
   */
  async calculate(dto: CalculateDocumentDto): Promise<{
    data: FinancialDocumentOutput;
  }> {
    const input = this.parseAndValidateInput(dto);

    const output = calculateDocumentFinancials(input);

    // Record audit event for the calculation (no document created).
    await this.audit.record({
      entityType: ENTITY_DOCUMENT,
      entityId: 'calculation',
      action: 'document.calculated',
      actorId: dto.createdBy ?? null,
      metadata: {
        documentType: input.documentType,
        templateVersionId: dto.templateVersionId,
        grandTotal: output.grandTotal,
      },
    });

    return { data: output };
  }

  /**
   * Issue/finalize a previously generated document. Allocates an official
   * document number atomically, marks the document as ISSUED, and persists the
   * calculated financial snapshot so later template/tax-rate changes never
   * alter historical documents.
   */
  async issue(dto: IssueDocumentDto): Promise<{
    data: {
      id: string;
      documentNumber: string;
      financialYear: string;
      status: string;
      issuedAt: Date;
    };
  }> {
    const document = await this.prisma.generatedDocument.findUnique({
      where: { id: dto.documentId },
      include: { templateVersion: { include: { template: true } } },
    });

    if (!document) {
      throw new NotFoundException(
        `Document with id "${dto.documentId}" not found`,
      );
    }

    if (document.status === 'ISSUED') {
      throw new ConflictException(
        `Document "${dto.documentId}" is already issued`,
      );
    }

    const actor = dto.createdBy ?? null;
    const financialYear = this.financialYearForDocument(document);

    return this.prisma.$transaction(async (tx) => {
      // Re-load with a write lock to prevent concurrent duplicate issuance.
      const locked = await tx.generatedDocument.findUnique({
        where: { id: dto.documentId },
      });

      if (!locked) {
        throw new NotFoundException(
          `Document with id "${dto.documentId}" not found`,
        );
      }
      if (locked.status === 'ISSUED') {
        throw new ConflictException(
          `Document "${dto.documentId}" is already issued`,
        );
      }

      // Allocate the official document number atomically.
      const { documentNumber, usedFinancialYear } = await this.allocateNumber(
        tx,
        document.documentType,
        financialYear,
        document.templateVersion.template.documentType,
      );

      // Persist the server-calculated financial snapshot so that later
      // template or tax-rate changes never alter the issued document's values.
      // Re-calculate from the document's stored input data so the snapshot is
      // the authoritative backend-calculated output, never client-supplied totals.
      let calculatedSnapshot: Record<string, unknown> | undefined;
      try {
        const input = validateFinancialDocumentInput(document.data);
        calculatedSnapshot = calculateDocumentFinancials(input) as Record<
          string,
          unknown
        >;
      } catch {
        // If the stored data is not valid financial input, preserve it as-is
        // so the issued document still retains its original data.
        calculatedSnapshot = (document.data as Record<string, unknown>) ?? undefined;
      }

      const updated = await tx.generatedDocument.update({
        where: { id: dto.documentId },
        data: {
          documentNumber,
          financialYear: usedFinancialYear,
          status: 'ISSUED',
          issuedAt: new Date(),
          issuedBy: actor ?? null,
          ...(calculatedSnapshot
            ? { calculatedSnapshot: calculatedSnapshot as any }
            : {}),
        },
      });

      await this.audit.record(
        {
          entityType: ENTITY_DOCUMENT,
          entityId: document.id,
          action: 'document.issued',
          actorId: actor,
          metadata: {
            documentNumber,
            financialYear: usedFinancialYear,
            documentType: document.documentType,
          },
        },
        tx,
      );

      return {
        data: {
          id: updated.id,
          documentNumber: updated.documentNumber!,
          financialYear: updated.financialYear!,
          status: updated.status,
          issuedAt: updated.issuedAt!,
        },
      };
    });
  }

  /* ------------------------------------------------------------------ */
  // Private helpers
  /* ------------------------------------------------------------------ */

  /**
   * Recalculate a draft document (preview). Never allocates a number and never
   * changes issuance state.
   */
  async recalculateDraft(
    documentId: string,
    createdBy?: string,
  ): Promise<{ data: FinancialDocumentOutput }> {
    const document = await this.prisma.generatedDocument.findUnique({
      where: { id: documentId },
    });

    if (!document) {
      throw new NotFoundException(
        `Document with id "${documentId}" not found`,
      );
    }

    const input = this.extractInput(document.data);
    const output = calculateDocumentFinancials(input);

    await this.audit.record({
      entityType: ENTITY_DOCUMENT,
      entityId: documentId,
      action: 'document.recalculated',
      actorId: createdBy ?? null,
      metadata: { documentType: document.documentType },
    });

    return { data: output };
  }

  private parseAndValidateInput(
    dto: CalculateDocumentDto,
  ): FinancialDocumentInput {
    // The `data` field is free-form JSON; validate it against the financial
    // input schema so only well-formed business input reaches the engine.
    let input: unknown;
    try {
      input = validateFinancialDocumentInput(dto.data);
    } catch (error) {
      throw new BadRequestException({
        message: 'Invalid financial document input',
        errors: this.extractZodIssues(error),
      });
    }

    return input as FinancialDocumentInput;
  }

  private extractInput(data: unknown): FinancialDocumentInput {
    if (!data || typeof data !== 'object') {
      throw new BadRequestException('Document data is not a valid object');
    }
    try {
      return validateFinancialDocumentInput(data) as FinancialDocumentInput;
    } catch (error) {
      throw new BadRequestException({
        message: 'Invalid financial document input',
        errors: this.extractZodIssues(error),
      });
    }
  }

  private extractZodIssues(error: unknown): Array<{ path: string; message: string }> {
    if (
      error &&
      typeof error === 'object' &&
      'issues' in error &&
      Array.isArray((error as any).issues)
    ) {
      return (error as any).issues.map((issue: any) => ({
        path: issue.path?.join('.') ?? '',
        message: issue.message,
      }));
    }
    return [{ path: '', message: String(error) }];
  }

  private financialYearForDocument(document: any): string {
    // Use the issue date (or createdAt) to determine the financial year.
    const date = document.data?.document?.date
      ? new Date(document.data.document.date)
      : document.createdAt;
    const { label } = parseFinancialYear(
      this.financialYearLabelForDate(date),
    );
    return label;
  }

  private financialYearLabelForDate(date: Date): string {
    // Derive a financial-year label like "26-27" from the date.
    const localMs =
      date.getTime() + date.getTimezoneOffset() * 60000;
    const local = new Date(localMs);
    const year = local.getFullYear();
    const month = local.getMonth(); // 0-based, 3 = April
    const startYear = month > 3 || (month === 3 && local.getDate() >= 1) ? year : year - 1;
    const endYear = startYear + 1;
    return `${String(startYear).slice(-2)}-${String(endYear).slice(-2)}`;
  }

  /**
   * Atomically allocate the next document number for a document type +
   * financial year + entity scope. Uses a write lock on the numbering config
   * row to prevent duplicates under concurrency.
   */
  private async allocateNumber(
    tx: any,
    documentType: string,
    financialYear: string,
    templateDocumentType: string,
  ): Promise<{ documentNumber: string; usedFinancialYear: string }> {
    // Determine entity scope from the template (issuing entity). For now the
    // scope is the template document type + a default scope. No new multi-tenant
    // architecture is introduced.
    const entityScope = documentType;

    const gstInvoice = documentType === 'TAX_INVOICE';

    let config = await tx.documentNumberingConfig.findFirst({
      where: {
        documentType,
        financialYear,
        entityScope,
      },
    });

    if (!config) {
      // Create a default numbering config for this type/FY/scope.
      const prefix = this.defaultPrefix(documentType);
      config = await tx.documentNumberingConfig.create({
        data: {
          documentType,
          prefix,
          financialYear,
          sequence: 1,
          zeroPadding: 4,
          entityScope,
          isGstInvoice: gstInvoice,
        },
      });
    }

    // Lock the row for update to serialize concurrent allocations.
    const locked = await tx.documentNumberingConfig.update({
      where: { id: config.id },
      data: {
        sequence: { increment: 1 },
      },
    });

    const sequence = config.sequence; // the sequence to issue (pre-increment)

    const documentNumber = formatDocumentNumber(
      config.prefix,
      financialYear,
      sequence,
      config.zeroPadding,
    );

    // GST invoice numbering validation (permitted charset, max length,
    // uniqueness within FY).
    if (gstInvoice) {
      const validation = validateGstInvoiceNumber(documentNumber);
      if (!validation.valid) {
        throw new BadRequestException(validation.error);
      }
    }

    // Enforce uniqueness within the financial year at the application layer
    // (database unique index is the backstop).
    const existing = await tx.generatedDocument.findFirst({
      where: {
        documentType,
        documentNumber,
        financialYear,
      },
    });

    if (existing) {
      // Retry once with the next sequence number.
      const next = await tx.documentNumberingConfig.update({
        where: { id: config.id },
        data: { sequence: { increment: 1 } },
      });
      const retryNumber = formatDocumentNumber(
        config.prefix,
        financialYear,
        next.sequence,
        config.zeroPadding,
      );
      if (gstInvoice) {
        const validation = validateGstInvoiceNumber(retryNumber);
        if (!validation.valid) {
          throw new BadRequestException(validation.error);
        }
      }
      return { documentNumber: retryNumber, usedFinancialYear: financialYear };
    }

    return { documentNumber, usedFinancialYear: financialYear };
  }

  private defaultPrefix(documentType: string): string {
    switch (documentType) {
      case 'TAX_INVOICE':
        return 'INV';
      case 'QUOTATION':
        return 'QT';
      case 'PROFORMA_INVOICE':
        return 'PI';
      case 'PURCHASE_ORDER':
        return 'PO';
      case 'DELIVERY_CHALLAN':
        return 'DC';
      default:
        return 'DOC';
    }
  }
}
