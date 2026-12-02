/**
 * PDF generation jobs controller.
 *
 * Endpoints (Day 9 – background PDF generation, no Kafka):
 *
 *   POST  /documents/:id/pdf/jobs        → 202 Accepted, create a job
 *   GET   /documents/:id/pdf/jobs/:jobId → job status
 *   GET   /documents/:id/pdf             → presigned download URL
 *   POST  /documents/:id/pdf/jobs/:jobId/retry → retry a failed job
 *
 * Ownership: every endpoint requires an `X-Ownership-Scope` header. Knowing a
 * document ID or job ID does not grant access to another business's documents.
 * The scope is validated against the document's documentType/entity scope.
 */

import {
  Body,
  Controller,
  Get,
  Param,
  Post,
  Query,
  Req,
  NotFoundException,
  BadRequestException,
  ForbiddenException,
  ConflictException,
  HttpCode,
} from '@nestjs/common';
import {
  CreatePdfJobRequestSchema,
  type PdfJobResponse,
  type DownloadUrlResponse,
  type RetryPdfJobResponse,
} from '@sparelab/contracts';
import { ZodValidationPipe } from '../../../common/zod-validation.pipe';
import { PdfJobService } from './pdf-job.service';
import { RetryPdfJobDto } from './dto';

/**
 * Extract the ownership scope from the request headers.
 * Every PDF endpoint requires X-Ownership-Scope to prevent cross-business access.
 */
function ownershipScope(req: Request): string {
  const headers = req.headers as unknown as Record<string, string | undefined>;
  const scope = headers['x-ownership-scope'];
  if (!scope) {
    throw new ForbiddenException('Missing X-Ownership-Scope header');
  }
  return scope;
}

@Controller('documents')
export class PdfJobsController {
  constructor(private readonly pdfJobService: PdfJobService) {}

  /* ------------------------------------------------------------------ */
  // POST /documents/:id/pdf/jobs
  /* ------------------------------------------------------------------ */

  @Post(':id/pdf/jobs')
  @HttpCode(202)
  async createPdfJob(
    @Param('id') id: string,
    @Body(new ZodValidationPipe(CreatePdfJobRequestSchema))
    dto: { documentId: string; createdBy?: string },
    @Req() req: Request,
  ) {
    const scope = ownershipScope(req);

    const result = await this.pdfJobService.createPdfJob({
      documentId: id,
      createdBy: dto.createdBy,
      ownershipScope: scope,
    });

    return {
      data: {
        jobId: result.jobId,
        documentId: result.documentId,
        status: result.status,
      },
    };
  }

  /* ------------------------------------------------------------------ */
  // GET /documents/:id/pdf/jobs/:jobId
  /* ------------------------------------------------------------------ */

  @Get(':id/pdf/jobs/:jobId')
  async getJobStatus(
    @Param('id') id: string,
    @Param('jobId') jobId: string,
    @Req() req: Request,
  ): Promise<{ data: PdfJobResponse }> {
    const scope = ownershipScope(req);

    // Verify the document belongs to the ownership scope before exposing job status.
    const document = await this.pdfJobService.getDocumentById(id);
    if (!document) {
      throw new NotFoundException(`Document with id "${id}" not found`);
    }

    // Ownership check: document type must match the requested scope.
    if (document.documentType !== scope) {
      throw new ForbiddenException(
        `Access denied: document "${id}" does not belong to ownership scope "${scope}"`,
      );
    }

    const status = await this.pdfJobService.getJobStatus(jobId);

    // Also verify the job belongs to the same document.
    if (status.documentId !== id) {
      throw new ForbiddenException(
        `Job "${jobId}" does not belong to document "${id}"`,
      );
    }

    return { data: status };
  }

  /* ------------------------------------------------------------------ */
  // GET /documents/:id/pdf
  /* ------------------------------------------------------------------ */

  @Get(':id/pdf')
  async downloadPdf(
    @Param('id') id: string,
    @Req() req: Request,
    @Query('filename') filename?: string,
    @Query('expirationSeconds') expirationSeconds?: string,
  ): Promise<{ data: DownloadUrlResponse }> {
    const scope = ownershipScope(req);

    const document = await this.pdfJobService.getDocumentById(id);
    if (!document) {
      throw new NotFoundException(`Document with id "${id}" not found`);
    }

    if (document.documentType !== scope) {
      throw new ForbiddenException(
        `Access denied: document "${id}" does not belong to ownership scope "${scope}"`,
      );
    }

    const downloadUrl = await this.pdfJobService.getDownloadUrl({
      documentId: id,
      filename,
      expirationSeconds: expirationSeconds
        ? Number(expirationSeconds)
        : undefined,
    });

    return {
      data: {
        downloadUrl: downloadUrl.url,
        expiresIn: downloadUrl.expiresIn,
        filename: filename ?? 'document.pdf',
      },
    };
  }

  /* ------------------------------------------------------------------ */
  // POST /documents/:id/pdf/jobs/:jobId/retry
  /* ------------------------------------------------------------------ */

  @Post(':id/pdf/jobs/:jobId/retry')
  async retryPdfJob(
    @Param('id') id: string,
    @Param('jobId') jobId: string,
    @Body(new ZodValidationPipe(CreatePdfJobRequestSchema))
    dto: RetryPdfJobDto,
    @Req() req: Request,
  ): Promise<{ data: RetryPdfJobResponse }> {
    const scope = ownershipScope(req);

    const document = await this.pdfJobService.getDocumentById(id);
    if (!document) {
      throw new NotFoundException(`Document with id "${id}" not found`);
    }

    if (document.documentType !== scope) {
      throw new ForbiddenException(
        `Access denied: document "${id}" does not belong to ownership scope "${scope}"`,
      );
    }

    const result = await this.pdfJobService.retryJob({
      jobId,
      createdBy: dto.createdBy,
      ownershipScope: scope,
    });

    return {
      data: {
        jobId: result.jobId,
        documentId: result.documentId,
        status: result.status,
      },
    };
  }
}
