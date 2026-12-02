export { HealthResponseSchema, healthResponseSchema, type HealthResponse } from './schemas/health';
export type { HealthCheckResponse } from './types/health';

export {
  type TemplateConfiguration,
  validateTemplateConfiguration,
  templateConfigurationSchema,
} from './schemas/template-config';
export type { TemplateDocumentType } from './schemas/template-config';
export { TemplateDocumentTypeSchema } from './schemas/template-config';
export type { TemplateStatus } from './schemas/template-config';
export { TemplateStatusSchema } from './schemas/template-config';
export type { Block } from './schemas/template-config';
export { BlockSchema } from './schemas/template-config';
export type { Section } from './schemas/template-config';
export { SectionSchema } from './schemas/template-config';

export {
  type DocumentData,
  type JsonObject,
  type JsonValue,
  validateDocumentData,
  documentDataSchema,
  jsonValueSchema,
} from './schemas/document-data';

export {
  type BlockStyle,
  type VisibilityCondition,
  BlockStyleSchema,
  VisibilityConditionSchema,
} from './schemas/template-config';

export {
  getBindingPath,
  resolveBinding,
  resolveBindingText,
  resolveText,
  resolveCellText,
} from './renderer/binding';
export { evaluateVisibility } from './renderer/visibility';
export {
  PAGE_SIZES,
  DEFAULT_MARGINS,
  contentBox,
  type PageSize,
  type PageSizeName,
} from './renderer/layout';
export { renderDocumentHtml } from './renderer/html';
export { blockToStyle } from './renderer/block-styles';

export {
  PdfJobStatusSchema,
  type PdfJobStatus,
  PdfGenerationRequestedEventSchema,
  type PdfGenerationRequestedEvent,
  PdfGenerationFailedEventSchema,
  type PdfGenerationFailedEvent,
  DocumentArtifactSchema,
  type DocumentArtifact,
  CreatePdfJobRequestSchema,
  type CreatePdfJobRequest,
  PdfJobResponseSchema,
  type PdfJobResponse,
  DocumentArtifactResponseSchema,
  type DocumentArtifactResponse,
  DownloadUrlResponseSchema,
  type DownloadUrlResponse,
  RetryPdfJobResponseSchema,
  type RetryPdfJobResponse,
} from './schemas/pdf-generation';

export {
  type CreateTemplateRequest,
  type UpdateTemplateRequest,
  type CreateTemplateVersionRequest,
  type PublishTemplateVersionRequest,
  type PaginationQuery,
  type DocumentType,
  createTemplateRequestSchema,
  updateTemplateRequestSchema,
  createTemplateVersionRequestSchema,
  publishTemplateVersionRequestSchema,
  paginationQuerySchema,
  documentTypeSchema,
} from './schemas/template-requests';

export {
  type CreateDocumentRequest,
  createDocumentRequestSchema,
} from './schemas/document-requests';

export {
  Decimal,
  type Decimal as DecimalType,
  ZERO,
  fromString,
  fromNumber,
  fromMinorUnits,
  toRaw,
  toFixed,
  toCurrency,
  compare,
  add,
  subtract,
  negate,
  multiply,
  divide,
  roundToDisplay,
  round,
  sum,
  max,
  clampZero,
  isNegative,
  isZero,
  SCALE,
  DISPLAY_SCALE,
} from './calculation/decimal';
export { calculateDocumentFinancials } from './calculation/financial-engine';
export {
  determineGstTreatment,
  calculateLineItemGst,
  calculateAdditionalChargeGst,
  decomposeInclusivePrice,
  formatGstRate,
  formatCurrency,
  type GstDetermination,
} from './calculation/gst-engine';
export { amountInWords, amountInWordsFromNumber } from './calculation/amount-in-words';
export {
  parseFinancialYear,
  financialYearForDate,
  formatDocumentNumber,
  parseDocumentNumber,
  validateGstInvoiceNumber,
  GST_INVOICE_CHARSET,
  GST_INVOICE_MAX_LENGTH,
  type FinancialYear,
} from './calculation/numbering';
export {
  FinancialLineItemInputSchema,
  FinancialLineItemOutputSchema,
  FinancialDocumentInputSchema,
  FinancialDocumentOutputSchema,
  CalculateDocumentRequestSchema,
  IssueDocumentRequestSchema,
  FinancialDocumentDataSchema,
  FinancialDocumentTypeSchema,
  TaxTreatmentSchema,
  DiscountTypeSchema,
  PricingBasisSchema,
  AdditionalChargeTaxTreatmentSchema,
  STANDARD_GST_RATES,
  isStandardGstRate,
  type StandardGstRate,
  type FinancialDocumentInput,
  type FinancialDocumentOutput,
  type FinancialDocumentType,
  type TaxTreatment,
  type DiscountType,
  type PricingBasis,
  type AdditionalChargeTaxTreatment,
  type CalculateDocumentRequest,
  type IssueDocumentRequest,
  type FinancialDocumentData,
  validateFinancialDocumentInput,
} from './schemas/financial-data';
