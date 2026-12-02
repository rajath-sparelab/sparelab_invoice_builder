/**
 * Shared PDF generation contracts.
 *
 * Defines the runtime event contracts and artifact metadata types used by the
 * asynchronous PDF generation pipeline (Day 9).
 *
 * Design principles:
 * - Events carry only the information required to identify and process a job —
 *   never PDF binaries, financial records, credentials or access tokens.
 * - PostgreSQL remains the authoritative source for document snapshots and job
 *   status; Kafka (when wired in) is responsible only for event delivery.
 * - Storage-specific details are kept separate from business document logic.
 */

import { z } from 'zod';
import { FinancialDocumentTypeSchema } from './financial-data';

// ---------------------------------------------------------------------------
// Job status
// ---------------------------------------------------------------------------

export const PdfJobStatusSchema = z.enum([
  'PENDING',
  'PROCESSING',
  'COMPLETED',
  'FAILED',
]);
export type PdfJobStatus = z.infer<typeof PdfJobStatusSchema>;

// ---------------------------------------------------------------------------
// PDF generation request event
//
// Published when a user requests asynchronous PDF generation for an issued
// document. The worker retrieves the authoritative document snapshot from
// PostgreSQL; this event carries only identifiers.
// ---------------------------------------------------------------------------

export const PdfGenerationRequestedEventSchema = z.object({
  eventId: z.string().uuid('eventId must be a UUID'),
  eventType: z.literal('pdf.generation.requested.v1'),
  eventVersion: z.literal(1),
  jobId: z.string().uuid('jobId must be a UUID'),
  documentId: z.string().uuid('documentId must be a UUID'),
  ownershipScope: z.string().trim().min(1),
  correlationId: z.string().trim().min(1),
  createdAt: z.string().datetime(),
});
export type PdfGenerationRequestedEvent = z.infer<
  typeof PdfGenerationRequestedEventSchema
>;

// ---------------------------------------------------------------------------
// PDF generation failed event
//
// Emitted when a job exhausts retries or cannot be processed.
// ---------------------------------------------------------------------------

export const PdfGenerationFailedEventSchema = z.object({
  eventId: z.string().uuid('eventId must be a UUID'),
  eventType: z.literal('pdf.generation.failed.v1'),
  eventVersion: z.literal(1),
  jobId: z.string().uuid('jobId must be a UUID'),
  documentId: z.string().uuid('documentId must be a UUID'),
  ownershipScope: z.string().trim().min(1),
  correlationId: z.string().trim().min(1),
  failureCategory: z.string().trim().min(1),
  attemptCount: z.number().int().nonnegative(),
  createdAt: z.string().datetime(),
});
export type PdfGenerationFailedEvent = z.infer<
  typeof PdfGenerationFailedEventSchema
>;

// ---------------------------------------------------------------------------
// Artifact metadata
//
// Persisted in PostgreSQL for each generated PDF. The complete PDF binary is
// stored in S3-compatible object storage, never in PostgreSQL.
// ---------------------------------------------------------------------------

export const DocumentArtifactSchema = z.object({
  artifactId: z.string().uuid(),
  documentId: z.string().uuid(),
  jobId: z.string().uuid(),
  bucket: z.string().trim().min(1),
  objectKey: z.string().trim().min(1),
  mimeType: z.string().trim().min(1).default('application/pdf'),
  fileSize: z.number().int().nonnegative(),
  sha256Checksum: z.string().trim().min(1),
  templateVersionId: z.string().uuid(),
  generationStatus: z.enum(['PENDING', 'COMPLETED', 'FAILED']),
  createdAt: z.string().datetime(),
});
export type DocumentArtifact = z.infer<typeof DocumentArtifactSchema>;

// ---------------------------------------------------------------------------
// Request / response DTOs for the PDF generation API.
// ---------------------------------------------------------------------------

export const CreatePdfJobRequestSchema = z.object({
  documentId: z.string().uuid('documentId must be a UUID'),
  createdBy: z.string().trim().min(1).max(200).optional(),
});
export type CreatePdfJobRequest = z.infer<typeof CreatePdfJobRequestSchema>;

export const PdfJobResponseSchema = z.object({
  jobId: z.string().uuid(),
  documentId: z.string().uuid(),
  status: PdfJobStatusSchema,
  createdAt: z.string().datetime(),
  completedAt: z.string().datetime().optional(),
  downloadAvailable: z.boolean(),
  failureCategory: z.string().optional(),
  sanitizedErrorMessage: z.string().optional(),
});
export type PdfJobResponse = z.infer<typeof PdfJobResponseSchema>;

export const DocumentArtifactResponseSchema = z.object({
  artifactId: z.string().uuid(),
  documentId: z.string().uuid(),
  jobId: z.string().uuid(),
  bucket: z.string(),
  objectKey: z.string(),
  mimeType: z.string(),
  fileSize: z.number(),
  sha256Checksum: z.string(),
  templateVersionId: z.string().uuid(),
  generationStatus: z.enum(['PENDING', 'COMPLETED', 'FAILED']),
  createdAt: z.string().datetime(),
});
export type DocumentArtifactResponse = z.infer<
  typeof DocumentArtifactResponseSchema
>;

export const DownloadUrlResponseSchema = z.object({
  downloadUrl: z.string().url(),
  expiresIn: z.number().int().nonnegative(),
  filename: z.string().trim().min(1),
});
export type DownloadUrlResponse = z.infer<typeof DownloadUrlResponseSchema>;

export const RetryPdfJobResponseSchema = z.object({
  jobId: z.string().uuid(),
  documentId: z.string().uuid(),
  status: PdfJobStatusSchema,
});
export type RetryPdfJobResponse = z.infer<typeof RetryPdfJobResponseSchema>;

export { z as pdfZod };
