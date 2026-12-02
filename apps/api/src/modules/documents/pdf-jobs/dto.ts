import {
  IsUUID,
  IsString,
  IsOptional,
  IsEnum,
} from 'class-validator';
import type { PdfJobStatus } from '@sparelab/contracts';

/**
 * DTO for requesting PDF generation for a document.
 */
export class CreatePdfJobDto {
  @IsUUID()
  documentId!: string;

  @IsString()
  @IsOptional()
  createdBy?: string;
}

/**
 * DTO for retrying a failed PDF job.
 */
export class RetryPdfJobDto {
  @IsString()
  @IsOptional()
  createdBy?: string;
}

/**
 * Response type for PDF job status.
 */
export interface PdfJobResponse {
  jobId: string;
  documentId: string;
  status: PdfJobStatus;
  createdAt: string;
  completedAt?: string;
  downloadAvailable: boolean;
  failureCategory?: string;
  sanitizedErrorMessage?: string;
}
