import {
  IsUUID,
  IsOptional,
  IsString,
  IsEnum,
  IsObject,
  ValidateNested,
} from 'class-validator';
import { Type } from 'class-transformer';
import {
  CalculateDocumentRequestSchema,
  IssueDocumentRequestSchema,
  type CalculateDocumentRequest,
  type IssueDocumentRequest,
} from '@sparelab/contracts';

/**
 * DTO for calculating document financial values.
 */
export class CalculateDocumentDto implements CalculateDocumentRequest {
  @IsUUID()
  @IsOptional()
  templateId?: string;

  @IsUUID()
  templateVersionId!: string;

  @IsEnum([
    'TAX_INVOICE',
    'QUOTATION',
    'PROFORMA_INVOICE',
    'PURCHASE_ORDER',
    'DELIVERY_CHALLAN',
  ])
  documentType!: CalculateDocumentRequest['documentType'];

  @IsObject()
  data!: CalculateDocumentRequest['data'];

  @IsString()
  @IsOptional()
  externalReferenceId?: string;

  @IsString()
  @IsOptional()
  createdBy?: string;
}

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
