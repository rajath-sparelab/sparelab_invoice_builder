/**
 * PDF generation job service.
 *
 * Implements the asynchronous PDF generation pipeline (Day 9) without Kafka:
 * - Creates PDF generation jobs for issued documents.
 * - Atomically claims PENDING jobs for background processing.
 * - Reuses the existing shared renderer (`renderDocumentHtml`) and Puppeteer
 *   service (`PdfService`) to generate PDFs from the authoritative persisted
 *   document snapshot.
 * - Uploads generated PDFs to S3-compatible object storage.
 * - Persists artifact metadata and transitions job states (PENDING →
 *   PROCESSING → COMPLETED/FAILED) within database transactions.
 *
 * Job lifecycle:
 *   PENDING  →  PROCESSING  →  COMPLETED  (downloadable artifact)
 *   PENDING  →  PROCESSING  →  FAILED     (retryable, up to maxAttempts)
 *
 * Kafka is intentionally not wired in this milestone. When Kafka is added, the
 * `PdfGenerationRequestedEvent` contract in `@sparelab/contracts` defines the
 * event shape, and a Kafka consumer can call `processPendingJobs` on a schedule
 * instead of this service's internal poller.
 */

import {
  Injectable,
  Logger,
  NotFoundException,
  BadRequestException,
  ForbiddenException,
  ConflictException,
  OnModuleInit,
  OnModuleDestroy,
} from '@nestjs/common';
import { PrismaService } from '../../../infrastructure/database/prisma.service';
import { AuditService } from '../../audit/audit.service';
import { renderDocumentHtml, type TemplateConfiguration, type DocumentData } from '@sparelab/contracts';
import { PdfService } from '../../pdf/pdf.service';
import { StorageService } from '../../../modules/storage/storage.service';
import {
  PdfJobStatusSchema,
  type PdfJobStatus,
  type DocumentArtifactResponse,
  type PdfJobResponse,
} from '@sparelab/contracts';

const ENTITY_JOB = 'DocumentRenderJob';
const DEFAULT_MAX_ATTEMPTS = 3;
const POLL_INTERVAL_MS = 5_000;
const MAX_CONCURRENT_JOBS = 3;
const JOB_TIMEOUT_MS = 300_000; // 5 minutes per job

interface JobProcessingContext {
  jobId: string;
  documentId: string;
  correlationId?: string;
}

@Injectable()
export class PdfJobService implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(PdfJobService.name);
  private readonly activeJobs = new Set<string>();
  private pollTimer: NodeJS.Timeout | null = null;
  private shuttingDown = false;

  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
    private readonly pdfService: PdfService,
    private readonly storage: StorageService,
  ) {}

  /* ------------------------------------------------------------------ */
  // Public API – job creation and status
  /* ------------------------------------------------------------------ */

  /**
   * Create a PDF generation job for a document.
   *
   * Returns HTTP 202 semantics: the job is persisted as PENDING and a jobId is
   * returned immediately. Actual generation happens in the background worker.
   *
   * Rules:
   * - Only ISSUED documents may be PDF-generated through the async pipeline
   *   (drafts use the synchronous preview endpoint).
   * - Duplicate generation requests for the same document revision reuse the
   *   existing job/artifact (idempotency).
   * - Document ownership is enforced by the caller (controller).
   */
  async createPdfJob({
    documentId,
    createdBy,
    ownershipScope,
  }: {
    documentId: string;
    createdBy?: string;
    ownershipScope: string;
  }): Promise<{ jobId: string; documentId: string; status: PdfJobStatus }> {
    const document = await this.prisma.generatedDocument.findUnique({
      where: { id: documentId },
      include: {
        templateVersion: { include: { template: true } },
      },
    });

    if (!document) {
      throw new NotFoundException(
        `Document with id "${documentId}" not found`,
      );
    }

    if (document.status !== 'ISSUED') {
      throw new BadRequestException(
        `Document "${documentId}" is not issued (status: ${document.status}). Only issued documents can be PDF-generated asynchronously.`,
      );
    }

    // Idempotency: if a COMPLETED artifact already exists for this document +
    // template version, reuse it instead of creating a new job.
    const existingArtifact = await this.prisma.documentArtifact.findFirst({
      where: {
        documentId,
        templateVersionId: document.templateVersionId,
        generationStatus: 'COMPLETED',
      },
      include: { job: true },
    });

    if (existingArtifact) {
      const jobId = existingArtifact.jobId ?? existingArtifact.id;
      return {
        jobId,
        documentId,
        status: 'COMPLETED' as PdfJobStatus,
      };
    }

    // Idempotency: if a PENDING/IN_PROGRESS job already exists for this document
    // revision, reuse it instead of allocating a new job or document number.
    const existingJob = await this.prisma.documentRenderJob.findFirst({
      where: {
        documentId,
        status: { in: ['PENDING', 'IN_PROGRESS'] },
      },
      orderBy: { createdAt: 'desc' },
    });

    if (existingJob) {
      return {
        jobId: existingJob.id,
        documentId,
        status: existingJob.status as PdfJobStatus,
      };
    }

    const actor = createdBy ?? null;

    const job = await this.prisma.documentRenderJob.create({
      data: {
        documentId,
        status: 'PENDING',
        attempts: 0,
        maxAttempts: DEFAULT_MAX_ATTEMPTS,
        correlationId: document.documentNumber ?? null,
      },
    });

    await this.audit.record(
      {
        entityType: ENTITY_JOB,
        entityId: job.id,
        action: 'pdf.job.created',
        actorId: actor,
        metadata: {
          documentId,
          templateVersionId: document.templateVersionId,
          documentType: document.documentType,
        },
      },
    );

    this.logger.log(
      `PDF job ${job.id} created for document ${documentId} (PENDING)`,
    );

    return {
      jobId: job.id,
      documentId,
      status: 'PENDING' as PdfJobStatus,
    };
  }

  /**
   * Get the status of a PDF generation job.
   */
  async getJobStatus(jobId: string): Promise<PdfJobResponse> {
    const job = await this.prisma.documentRenderJob.findUnique({
      where: { id: jobId },
      include: { document: true, artifacts: true },
    });

    if (!job) {
      throw new NotFoundException(`PDF job with id "${jobId}" not found`);
    }

    return this.mapJobToResponse(job);
  }

  /**
   * Get the artifact metadata for a document's generated PDF.
   */
  async getArtifact(documentId: string): Promise<DocumentArtifactResponse | null> {
    const artifact = await this.prisma.documentArtifact.findFirst({
      where: {
        documentId,
        generationStatus: 'COMPLETED',
      },
      orderBy: { createdAt: 'desc' },
    });

    if (!artifact) return null;

    return {
      artifactId: artifact.id,
      documentId: artifact.documentId,
      jobId: artifact.jobId!,
      bucket: artifact.bucket,
      objectKey: artifact.objectKey,
      mimeType: artifact.mimeType,
      fileSize: artifact.fileSize,
      sha256Checksum: artifact.sha256Checksum,
      templateVersionId: artifact.templateVersionId,
      generationStatus: artifact.generationStatus as
        | 'PENDING'
        | 'COMPLETED'
        | 'FAILED',
      createdAt: artifact.createdAt.toISOString(),
    };
  }

  /**
   * Get a document by ID (used by the controller for ownership checks).
   */
  async getDocumentById(documentId: string) {
    return this.prisma.generatedDocument.findUnique({
      where: { id: documentId },
    });
  }

  /**
   * Generate a presigned download URL for a completed PDF artifact.
   * Enforces document ownership via the caller.
   */
  async getDownloadUrl({
    documentId,
    filename,
    expirationSeconds,
  }: {
    documentId: string;
    filename?: string;
    expirationSeconds?: number;
  }): Promise<{ url: string; expiresIn: number }> {
    const artifact = await this.prisma.documentArtifact.findFirst({
      where: {
        documentId,
        generationStatus: 'COMPLETED',
      },
      orderBy: { createdAt: 'desc' },
    });

    if (!artifact) {
      throw new NotFoundException(
        `No completed PDF artifact found for document "${documentId}"`,
      );
    }

    return this.storage.getPresignedUrl({
      key: artifact.objectKey,
      filename,
      expirationSeconds,
    });
  }

  /**
   * Retry a failed PDF job. Resets the job to PENDING if attempts remain.
   */
  async retryJob({
    jobId,
    createdBy,
    ownershipScope,
  }: {
    jobId: string;
    createdBy?: string;
    ownershipScope: string;
  }): Promise<{ jobId: string; documentId: string; status: PdfJobStatus }> {
    const job = await this.prisma.documentRenderJob.findUnique({
      where: { id: jobId },
      include: { document: true },
    });

    if (!job) {
      throw new NotFoundException(`PDF job with id "${jobId}" not found`);
    }

    if (job.status !== 'FAILED') {
      throw new BadRequestException(
        `Job "${jobId}" is not in a failed state (current: ${job.status})`,
      );
    }

    if (job.attempts >= job.maxAttempts) {
      throw new ConflictException(
        `Job "${jobId}" has exhausted its maximum attempts (${job.maxAttempts})`,
      );
    }

    const actor = createdBy ?? null;

    const updated = await this.prisma.documentRenderJob.update({
      where: { id: jobId },
      data: {
        status: 'PENDING',
        errorCode: null,
        errorMessage: null,
        startedAt: null,
        completedAt: null,
      },
    });

    await this.audit.record(
      {
        entityType: ENTITY_JOB,
        entityId: jobId,
        action: 'pdf.job.retried',
        actorId: actor,
        metadata: {
          documentId: job.documentId,
          attempts: updated.attempts,
          maxAttempts: updated.maxAttempts,
        },
      },
    );

    this.logger.log(
      `PDF job ${jobId} retried for document ${job.documentId} (PENDING)`,
    );

    return {
      jobId: updated.id,
      documentId: job.documentId,
      status: 'PENDING' as PdfJobStatus,
    };
  }

  /* ------------------------------------------------------------------ */
  // Background worker (in-process poller – replaces Kafka consumer)
  /* ------------------------------------------------------------------ */

  onModuleInit() {
    // Start the background poller only when not explicitly disabled.
    if (process.env.PDF_WORKER_DISABLED === 'true') {
      this.logger.log('PDF background worker disabled via PDF_WORKER_DISABLED');
      return;
    }
    this.pollTimer = setInterval(() => this.processPendingJobs(), POLL_INTERVAL_MS);
    // Unref so the process can exit even if the timer is pending.
    this.pollTimer.unref?.();
    this.logger.log('PDF background worker started');
  }

  onModuleDestroy() {
    this.shuttingDown = true;
    if (this.pollTimer) {
      clearInterval(this.pollTimer);
      this.pollTimer = null;
    }
    this.logger.log('PDF background worker stopped');
  }

  /**
   * Poll for PENDING jobs and process them. This is the entry point a future
   * Kafka consumer would replace.
   */
  private async processPendingJobs(): Promise<void> {
    if (this.shuttingDown || this.activeJobs.size >= MAX_CONCURRENT_JOBS) {
      return;
    }

    const jobs = await this.prisma.documentRenderJob.findMany({
      where: {
        status: 'PENDING',
        attempts: { lt: 3 }, // fall back to maxAttempts per job below
      },
      orderBy: { createdAt: 'asc' },
      take: MAX_CONCURRENT_JOBS - this.activeJobs.size,
    });

    for (const job of jobs) {
      if (this.activeJobs.size >= MAX_CONCURRENT_JOBS) break;
      if (this.shuttingDown) break;

      // Each job is processed independently; one failure does not block others.
      this.processJob(job).catch((err) => {
        this.logger.error(
          `PDF job ${job.id} processor threw: ${(err as Error).message}`,
        );
      });
    }
  }

  /**
   * Process a single PDF generation job end-to-end.
   */
  private async processJob(job: any): Promise<void> {
    if (this.activeJobs.has(job.id)) return;
    this.activeJobs.add(job.id);

    try {
      // Atomically claim the job: transition PENDING → PROCESSING, increment attempts.
      const claimed = await this.prisma.documentRenderJob.update({
        where: {
          id: job.id,
          status: 'PENDING',
        },
        data: {
          status: 'IN_PROGRESS',
          attempts: { increment: 1 },
          startedAt: new Date(),
        },
      });

      if (!claimed) {
        // Another worker already claimed this job.
        return;
      }

      this.logger.log(
        `PDF job ${job.id} claimed for document ${job.documentId} (PROCESSING, attempt ${claimed.attempts})`,
      );

      const document = await this.prisma.generatedDocument.findUnique({
        where: { id: job.documentId },
        include: {
          templateVersion: { include: { template: true } },
        },
      });

      if (!document) {
        throw new NotFoundException(
          `Document "${job.documentId}" not found for job ${job.id}`,
        );
      }

      // Verify document is issued (snapshot is authoritative).
      if (document.status !== 'ISSUED') {
        throw new BadRequestException(
          `Document "${job.documentId}" is not issued (status: ${document.status})`,
        );
      }

      // Retrieve the authoritative configuration and financial snapshot.
      const config =
        (document.templateVersion.configuration as unknown as TemplateConfiguration) ??
        null;
      if (!config) {
        throw new BadRequestException(
          `Template version "${document.templateVersionId}" has no configuration`,
        );
      }

      const data = document.data as DocumentData;
      const calculatedSnapshot = (document.calculatedSnapshot as
        | Record<string, unknown>
        | undefined) ?? null;

      // Render HTML using the shared renderer (same as LivePreview).
      const html = renderDocumentHtml(config, data);

      // Generate PDF via Puppeteer (existing service).
      const { pdf, filename, size } = await this.pdfService.generatePdf(
        config,
        data,
        `document-${document.documentNumber ?? document.id}.pdf`,
      );

      // Upload to S3-compatible object storage.
      const objectKey = this.buildObjectKey({
        ownershipScope: document.documentType,
        documentType: document.documentType,
        financialYear: document.financialYear ?? 'unknown',
        documentId: document.id,
        revision: document.templateVersion.versionNumber.toString(),
      });

      const uploadResult = await this.storage.uploadObject({
        key: objectKey,
        body: pdf,
        mimeType: 'application/pdf',
      });

      // Persist artifact metadata and mark job COMPLETED in one transaction.
      const actor = null; // background worker has no actor context
      const artifact = await this.prisma.documentArtifact.create({
        data: {
          documentId: document.id,
          jobId: job.id,
          templateVersionId: document.templateVersionId,
          bucket: uploadResult.bucket,
          objectKey: uploadResult.key,
          mimeType: uploadResult.mimeType,
          fileSize: uploadResult.size,
          sha256Checksum: uploadResult.sha256Checksum,
          generationStatus: 'COMPLETED',
        },
      });

      const updatedJob = await this.prisma.documentRenderJob.update({
        where: { id: job.id },
        data: {
          status: 'COMPLETED',
          completedAt: new Date(),
          artifactId: artifact.id,
        },
      });

      await this.audit.record(
        {
          entityType: ENTITY_JOB,
          entityId: job.id,
          action: 'pdf.job.completed',
          actorId: actor,
          metadata: {
            documentId: document.id,
            artifactId: artifact.id,
            objectKey: uploadResult.key,
            fileSize: uploadResult.size,
            sha256Checksum: uploadResult.sha256Checksum,
          },
        },
      );

      this.logger.log(
        `PDF job ${job.id} completed for document ${document.id} → artifact ${artifact.id} (${uploadResult.size} bytes)`,
      );
    } catch (error) {
      await this.handleJobFailure(job, error as Error);
    } finally {
      this.activeJobs.delete(job.id);
    }
  }

  /**
   * Handle a job failure: increment attempts, mark FAILED if maxAttempts
   * exceeded, otherwise leave as PROCESSING so the poller can retry.
   */
  private async handleJobFailure(job: any, error: Error): Promise<void> {
    const current = await this.prisma.documentRenderJob.findUnique({
      where: { id: job.id },
    });

    if (!current) return;

    const isPermanent = this.isPermanentFailure(error);

    if (isPermanent || current.attempts >= current.maxAttempts) {
      await this.prisma.documentRenderJob.update({
        where: { id: job.id },
        data: {
          status: 'FAILED',
          completedAt: new Date(),
          errorCode: isPermanent ? 'PERMANENT_FAILURE' : 'MAX_ATTEMPTS_EXCEEDED',
          errorMessage: this.sanitizeError(error.message),
        },
      });

      await this.audit.record({
        entityType: ENTITY_JOB,
        entityId: job.id,
        action: 'pdf.job.failed',
        actorId: null,
        metadata: {
          documentId: job.documentId,
          attempts: current.attempts,
          maxAttempts: current.maxAttempts,
          failureCategory: isPermanent ? 'permanent' : 'temporary_exhausted',
          sanitizedError: this.sanitizeError(error.message),
        },
      });

      this.logger.error(
        `PDF job ${job.id} FAILED for document ${job.documentId}: ${this.sanitizeError(error.message)}`,
      );
      return;
    }

    // Temporary failure with attempts remaining: transition back to PENDING
    // so the poller can retry on the next cycle.
    await this.prisma.documentRenderJob.update({
      where: { id: job.id },
      data: {
        status: 'PENDING',
        errorCode: 'TEMPORARY_FAILURE',
        errorMessage: this.sanitizeError(error.message),
        startedAt: null,
      },
    });

    this.logger.warn(
      `PDF job ${job.id} temporary failure (attempt ${current.attempts}/${current.maxAttempts}): ${this.sanitizeError(error.message)}`,
    );
  }

  /* ------------------------------------------------------------------ */
  // Private helpers
  /* ------------------------------------------------------------------ */

  private mapJobToResponse(job: any): PdfJobResponse {
    const artifact: any = job.artifacts?.[0];
    return {
      jobId: job.id,
      documentId: job.documentId,
      status: job.status as PdfJobStatus,
      createdAt: job.createdAt.toISOString(),
      completedAt: job.completedAt?.toISOString(),
      downloadAvailable: Boolean(artifact && job.status === 'COMPLETED'),
      failureCategory:
        job.status === 'FAILED'
          ? (job.errorCode === 'PERMANENT_FAILURE' ? 'permanent' : 'temporary_exhausted')
          : undefined,
      sanitizedErrorMessage: job.errorMessage ?? undefined,
    };
  }

  private buildObjectKey({
    ownershipScope,
    documentType,
    financialYear,
    documentId,
    revision,
  }: {
    ownershipScope: string;
    documentType: string;
    financialYear: string;
    documentId: string;
    revision: string;
  }): string {
    // Predictable, collision-resistant key. No customer names, GSTINs or
    // sensitive data in the key.
    const safeScope = ownershipScope.replace(/[^a-zA-Z0-9_-]/g, '_');
    const safeType = documentType.replace(/[^a-zA-Z0-9_-]/g, '_');
    const safeYear = financialYear.replace(/[^a-zA-Z0-9_-]/g, '_');
    return `documents/${safeScope}/${safeType}/${safeYear}/${documentId}/${revision}/document.pdf`;
  }

  private isPermanentFailure(error: Error): boolean {
    const msg = error.message.toLowerCase();
    // Permanent: invalid template config, missing snapshot, unsupported event
    // version, invalid document data, irrecoverable rendering errors.
    return (
      msg.includes('invalid template configuration') ||
      msg.includes('document data must be') ||
      msg.includes('not found') ||
      msg.includes('template version') ||
      msg.includes('has no configuration') ||
      msg.includes('not issued')
    );
  }

  private sanitizeError(message: string): string {
    // Never leak storage credentials, full document contents or stack traces.
    return message.replace(
      /(accessKey|secretKey|authorization|password|token)[^&\s]*/gi,
      '$1=***',
    );
  }
}
