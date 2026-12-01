import { IsUUID, IsString, IsOptional } from 'class-validator';
import type { IssueDocumentRequest } from '@sparelab/contracts';

/**
 * DTO for issuing/finalizing a document.
 */
export class IssueDocumentDto implements IssueDocumentRequest {
  @IsUUID()
  documentId!: string;

  @IsString()
  @IsOptional()
  createdBy?: string;
}
