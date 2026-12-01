-- Add ISSUED document status and financial/numbering fields to GeneratedDocument
ALTER TYPE "DocumentStatus" ADD VALUE IF NOT EXISTS 'ISSUED';

-- Alter DocumentStatus enum (PostgreSQL: ADD VALUE is the only safe non-destructive change)
-- Add new columns to GeneratedDocument
ALTER TABLE "GeneratedDocument" ADD COLUMN "financialYear" TEXT;
ALTER TABLE "GeneratedDocument" ADD COLUMN "issuedAt" TIMESTAMP(3);
ALTER TABLE "GeneratedDocument" ADD COLUMN "issuedBy" TEXT;
ALTER TABLE "GeneratedDocument" ADD COLUMN "calculatedSnapshot" JSONB;

-- Indexes
CREATE INDEX "GeneratedDocument_documentNumber_idx" ON "GeneratedDocument"("documentNumber");
CREATE UNIQUE INDEX "GeneratedDocument_documentType_documentNumber_financialYear_key"
  ON "GeneratedDocument"("documentType", "documentNumber", "financialYear");

-- DocumentNumberingConfig: per document type + financial year + scope numbering config
CREATE TABLE "DocumentNumberingConfig" (
    "id" TEXT NOT NULL,
    "documentType" TEXT NOT NULL,
    "prefix" TEXT NOT NULL,
    "financialYear" TEXT NOT NULL,
    "sequence" INTEGER NOT NULL DEFAULT 1,
    "zeroPadding" INTEGER NOT NULL DEFAULT 4,
    "entityScope" TEXT,
    "isGstInvoice" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "DocumentNumberingConfig_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "DocumentNumberingConfig_documentType_financialYear_entityScope_key"
  ON "DocumentNumberingConfig"("documentType", "financialYear", "entityScope");

CREATE INDEX "DocumentNumberingConfig_documentType_idx" ON "DocumentNumberingConfig"("documentType");
CREATE INDEX "DocumentNumberingConfig_financialYear_idx" ON "DocumentNumberingConfig"("financialYear");

-- FinancialYearSequence: tracks last allocated sequence per document type + FY + scope
CREATE TABLE "FinancialYearSequence" (
    "id" TEXT NOT NULL,
    "documentType" TEXT NOT NULL,
    "financialYear" TEXT NOT NULL,
    "entityScope" TEXT,
    "lastSequence" INTEGER NOT NULL DEFAULT 0,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "FinancialYearSequence_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "FinancialYearSequence_documentType_financialYear_entityScope_key"
  ON "FinancialYearSequence"("documentType", "financialYear", "entityScope");
