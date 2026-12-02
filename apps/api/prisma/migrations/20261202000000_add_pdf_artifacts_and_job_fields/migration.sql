-- Day 9: Add PDF artifact metadata and extend DocumentRenderJob fields
-- PostgreSQL safe, non-destructive migration

-- Add new columns to DocumentRenderJob
ALTER TABLE "DocumentRenderJob" ADD COLUMN "attempts" INTEGER NOT NULL DEFAULT 0;
ALTER TABLE "DocumentRenderJob" ADD COLUMN "maxAttempts" INTEGER NOT NULL DEFAULT 3;
ALTER TABLE "DocumentRenderJob" ADD COLUMN "errorCode" TEXT;
ALTER TABLE "DocumentRenderJob" ADD COLUMN "errorMessage" TEXT;
ALTER TABLE "DocumentRenderJob" ADD COLUMN "correlationId" TEXT;
ALTER TABLE "DocumentRenderJob" ADD COLUMN "artifactId" TEXT;

-- Indexes for job claiming and status queries
CREATE INDEX "DocumentRenderJob_status_idx" ON "DocumentRenderJob"("status");
CREATE INDEX "DocumentRenderJob_documentId_idx" ON "DocumentRenderJob"("documentId");
CREATE INDEX "DocumentRenderJob_correlationId_idx" ON "DocumentRenderJob"("correlationId");

-- DocumentArtifact: metadata for each generated PDF artifact
CREATE TABLE "DocumentArtifact" (
    "id" TEXT NOT NULL,
    "documentId" TEXT NOT NULL,
    "jobId" TEXT,
    "templateVersionId" TEXT NOT NULL,
    "bucket" TEXT NOT NULL,
    "objectKey" TEXT NOT NULL,
    "mimeType" TEXT NOT NULL DEFAULT 'application/pdf',
    "fileSize" INTEGER NOT NULL,
    "sha256Checksum" TEXT NOT NULL,
    "generationStatus" TEXT NOT NULL DEFAULT 'COMPLETED',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "DocumentArtifact_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "DocumentArtifact_documentId_idx" ON "DocumentArtifact"("documentId");
CREATE INDEX "DocumentArtifact_jobId_idx" ON "DocumentArtifact"("jobId");
CREATE INDEX "DocumentArtifact_objectKey_idx" ON "DocumentArtifact"("objectKey");

CREATE UNIQUE INDEX "DocumentArtifact_documentId_templateVersionId_key"
  ON "DocumentArtifact"("documentId", "templateVersionId");

-- Foreign key: DocumentArtifact.jobId -> DocumentRenderJob.id
ALTER TABLE "DocumentArtifact" ADD CONSTRAINT "DocumentArtifact_jobId_fkey"
  FOREIGN KEY ("jobId") REFERENCES "DocumentRenderJob"("id") ON DELETE SET NULL;
